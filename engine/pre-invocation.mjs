import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sliceUtf8Bytes } from "./lib/output.mjs";

const MASTER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STATE_TTL_MS = 48 * 60 * 60 * 1000;
const MAX_STATE_FILES = 50;
const STATE_FILE_RE = /^conv-[0-9a-f]+\.json$/;
const GATE_PROMPT_RE = /(?<![\p{L}\p{N}_])(push|release|merge|publish|deploy|audit|verify|kiểm thử|nghiệm thu|bàn giao|hoàn thành|chốt mốc)(?![\p{L}\p{N}_])/iu;

function rotateStates(dir) {
  try {
    const now = Date.now();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const items = [];
    for (const ent of entries) {
      if (!ent.isFile() || !STATE_FILE_RE.test(ent.name)) continue;
      const full = path.join(dir, ent.name);
      try {
        const st = fs.statSync(full);
        if (now - st.mtimeMs > STATE_TTL_MS) fs.unlinkSync(full);
        else items.push({ full, mtimeMs: st.mtimeMs });
      } catch (_err) {
        continue;
      }
    }
    if (items.length >= MAX_STATE_FILES) {
      items.sort((a, b) => a.mtimeMs - b.mtimeMs);
      for (let i = 0; i < items.length - MAX_STATE_FILES + 1; i++) {
        try {
          fs.unlinkSync(items[i].full);
        } catch (_err) {
          continue;
        }
      }
    }
  } catch (err) {
    if (process.env.SOCRATIC_DEBUG) console.error(err.message);
  }
}

function getMemorySignature(workDir) {
  const parts = [];
  for (const name of ["00-STATE.md", "04-DOMAIN-RULES.md"]) {
    const p = path.join(workDir, ".ai-memory", name);
    try {
      const st = fs.statSync(p);
      parts.push(`${name}:${Math.trunc(st.mtimeMs)}:${st.size}`);
    } catch (_err) {
      parts.push(`${name}:0`);
    }
  }
  return parts.join("|");
}

function extractActiveFocus(workDir) {
  const stateFile = path.join(workDir, ".ai-memory", "00-STATE.md");
  if (!fs.existsSync(stateFile)) return "";
  try {
    const lines = fs.readFileSync(stateFile, "utf8").replace(/\r\n/g, "\n").split("\n");
    const picked = lines
      .filter((l) => /DANG LAM|ĐANG LÀM|^\s*1\.\s+/.test(l))
      .slice(0, 2)
      .map((l) => l.trim().slice(0, 120));
    return picked.join(" | ");
  } catch (_err) {
    return "";
  }
}

function loadState(stateFile) {
  if (!fs.existsSync(stateFile)) return null;
  try {
    return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch (_err) {
    return null;
  }
}

function saveState(stateDir, stateFile, obj) {
  try {
    fs.mkdirSync(stateDir, { recursive: true });
    rotateStates(stateDir);
    fs.writeFileSync(stateFile, JSON.stringify(obj), "utf8");
    return true;
  } catch (_err) {
    return false;
  }
}

export function buildPreInvocationPayload(rawStdin, opts = {}) {
  if (!rawStdin || !rawStdin.trim()) return "{}";
  let payload;
  try {
    payload = JSON.parse(rawStdin);
  } catch (_err) {
    return "{}";
  }

  const workDir = typeof payload.cwd === "string" && payload.cwd.trim()
    ? payload.cwd
    : (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0] ? String(payload.workspacePaths[0]) : "");
  if (!workDir || !fs.existsSync(workDir)) return "{}";

  const hasMem = fs.existsSync(path.join(workDir, ".ai-memory"));
  const hasMaster = fs.existsSync(path.join(workDir, ".master"));
  if (!hasMem && !hasMaster) return "{}";

  const invocationNum = Number(payload.invocationNum) || 0;
  const initialNumSteps = Number(payload.initialNumSteps) || 0;
  const lastUserInput = typeof payload.lastUserInput === "string" ? payload.lastUserInput.trim() : "";
  const convKey = String(payload.conversationId || workDir);
  const convHash = crypto.createHash("sha256").update(convKey).digest("hex").slice(0, 16);

  const stateDir = opts.stateDir || path.join(os.tmpdir(), "socratic-kit-state");
  const stateFile = path.join(stateDir, `conv-${convHash}.json`);
  const prev = loadState(stateFile);
  const memSig = hasMem ? getMemorySignature(workDir) : "";

  if (!prev || invocationNum <= 1) {
    saveState(stateDir, stateFile, {
      lastReanchorInvocation: 0,
      lastSteps: initialNumSteps,
      lastMemSig: memSig,
      lastGatePrompt: "",
    });
    return "{}";
  }

  const reasons = [];
  if (initialNumSteps > 0 && prev.lastSteps > 0 && initialNumSteps < prev.lastSteps) {
    reasons.push("compacted");
  }
  if (invocationNum >= 12 && (invocationNum - (prev.lastReanchorInvocation || 0)) >= 12) {
    reasons.push("periodic");
  }
  if (memSig && prev.lastMemSig && memSig !== prev.lastMemSig && (invocationNum - (prev.lastReanchorInvocation || 0)) >= 2) {
    reasons.push("memory_updated");
  }
  const isGatePrompt = Boolean(lastUserInput && GATE_PROMPT_RE.test(lastUserInput) && lastUserInput !== prev.lastGatePrompt);
  if (isGatePrompt) {
    reasons.push("phase_gate");
  }

  if (reasons.length === 0) {
    saveState(stateDir, stateFile, {
      ...prev,
      lastSteps: initialNumSteps || prev.lastSteps,
    });
    return "{}";
  }

  saveState(stateDir, stateFile, {
    lastReanchorInvocation: invocationNum,
    lastSteps: initialNumSteps || prev.lastSteps,
    lastMemSig: memSig || prev.lastMemSig,
    lastGatePrompt: isGatePrompt ? lastUserInput : prev.lastGatePrompt,
  });

  const focus = hasMem ? extractActiveFocus(workDir) : "";
  const lines = [
    `[Socratic Re-Anchor | ${reasons.join("+")}]`,
    focus ? `Active Focus: ${focus}` : "Memory: check .ai-memory/00-STATE.md & 04-DOMAIN-RULES.md",
    `Recall: if unsure of any rule, call socratic_ops(action:"recall", query:"<keyword>") (Master Root: ${MASTER_ROOT}).`,
  ];
  if (reasons.includes("phase_gate")) {
    lines.push("Gate reminder: verify Skill 03 (audit, cleanroom, E2E, Red-Team) & pre-push before claiming done/pushing.");
  }
  if (invocationNum >= 20) {
    lines.push("Context tip: consider /compact after this milestone to keep prompt cache fast.");
  }

  const msg = sliceUtf8Bytes(lines.join("\n"), 750);
  return JSON.stringify({
    injectSteps: [{ systemMessage: { systemMessage: msg } }],
  });
}

function readStdinQuick(timeoutMs = 250) {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      resolve("");
      return;
    }
    const chunks = [];
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    };
    const timer = setTimeout(done, timeoutMs);
    process.stdin.on("data", (d) => chunks.push(d));
    process.stdin.on("end", () => { clearTimeout(timer); done(); });
    process.stdin.on("error", () => { clearTimeout(timer); done(); });
    process.stdin.resume();
  });
}

const isEntrypoint = (() => {
  try {
    return process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch (_err) {
    return false;
  }
})();

if (isEntrypoint) {
  try {
    const rawIn = await readStdinQuick();
    process.stdout.write(buildPreInvocationPayload(rawIn));
  } catch (_err) {
    process.stdout.write("{}");
  }
}
