import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXCLUDED_DIRS } from "./lib/fs-safe.mjs";
import { sliceUtf8Bytes } from "./lib/output.mjs";

const MASTER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function safeGit(cwd, argv) {
  try {
    return execFileSync("git", ["-C", cwd, ...argv], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1200,
    }).trim();
  } catch (_err) {
    return "";
  }
}

function getGitSummary(workDir) {
  if (!fs.existsSync(path.join(workDir, ".git", "HEAD"))) return "";
  const branch = safeGit(workDir, ["rev-parse", "--abbrev-ref", "HEAD"]) || "?";
  const dirtyRaw = safeGit(workDir, ["status", "--porcelain"]);
  const dirty = dirtyRaw ? dirtyRaw.split(/\r?\n/).length : 0;
  const commitsRaw = safeGit(workDir, ["log", "--oneline", "-n", "3"]);
  const commits = commitsRaw ? commitsRaw.split(/\r?\n/).map((c) => `  ${c}`).join("\n") : "";
  return `[GIT] Branch: ${branch} | Uncommitted: ${dirty}${commits ? "\n" + commits : ""}`;
}

function getTwoLevelTree(workDir) {
  const lines = [];
  let top;
  try {
    top = fs.readdirSync(workDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch (_err) {
    return "";
  }
  for (const ent of top) {
    if (lines.length >= 24) break;
    if (ent.isDirectory()) {
      if (EXCLUDED_DIRS.has(ent.name)) continue;
      let children = [];
      try {
        children = fs.readdirSync(path.join(workDir, ent.name), { withFileTypes: true })
          .filter((c) => !(c.isDirectory() && EXCLUDED_DIRS.has(c.name)))
          .slice(0, 6)
          .map((c) => (c.isDirectory() ? `${c.name}/` : c.name));
      } catch (_err) {
        children = [];
      }
      lines.push(`  ${ent.name}/${children.length ? " -> " + children.join(", ") : ""}`);
    } else if (ent.isFile()) {
      lines.push(`  ${ent.name}`);
    }
  }
  return lines.join("\n");
}

function getDetectedScripts(workDir) {
  const pkgPath = path.join(workDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (pkg.scripts && Object.keys(pkg.scripts).length > 0) {
        return `package.json scripts: ${Object.keys(pkg.scripts).slice(0, 10).join(", ")}`;
      }
    } catch (_err) {
      return "";
    }
  }
  if (fs.existsSync(path.join(workDir, "pyproject.toml"))) return "Python project (pyproject.toml detected)";
  if (fs.existsSync(path.join(workDir, "Cargo.toml"))) return "Rust project (Cargo.toml detected)";
  if (fs.existsSync(path.join(workDir, "go.mod"))) return "Go project (go.mod detected)";
  return "";
}

export function buildSessionStartPayload(rawStdin) {
  let workDir = "";
  if (rawStdin && rawStdin.trim()) {
    try {
      const payload = JSON.parse(rawStdin);
      if (typeof payload.cwd === "string" && payload.cwd.trim()) workDir = payload.cwd;
      else if (Array.isArray(payload.workspacePaths) && payload.workspacePaths.length > 0) {
        workDir = String(payload.workspacePaths[0]);
      }
    } catch (_err) {
      return "{}";
    }
  }

  if (!workDir || !fs.existsSync(workDir)) return "{}";

  const stateFile = path.join(workDir, ".ai-memory", "00-STATE.md");
  const gitSummary = getGitSummary(workDir);
  let msg = "";

  if (fs.existsSync(stateFile)) {
    const stateLines = fs.readFileSync(stateFile, "utf8").replace(/\r\n/g, "\n").split("\n").slice(0, 35);
    msg = [
      "[Socratic Master OS - Auto Session Memory]",
      `Master Root: ${MASTER_ROOT}`,
      gitSummary,
      "Local .ai-memory/00-STATE.md:",
      stateLines.join("\n").trim(),
      "",
      "TOKEN DISCIPLINE: Read .ai-memory/01-MAP.md & 04-DOMAIN-RULES.md on demand; prefer batched MCP tools (batch_search, quick_outline, read_slices, apply_edits, run_checks) over brute-force scans.",
    ].filter(Boolean).join("\n");
  } else {
    const tree = getTwoLevelTree(workDir);
    const scripts = getDetectedScripts(workDir);
    msg = [
      "[Socratic Master OS - Cold-Start Workspace Snapshot]",
      `Master Root: ${MASTER_ROOT}`,
      gitSummary,
      scripts,
      tree ? `Layout:\n${tree}` : "",
      "Tip: Use `socratic_ops(bootstrap)` or read MASTER.md to initialize .ai-memory/ before large tasks.",
    ].filter(Boolean).join("\n");
  }

  const cappedMsg = sliceUtf8Bytes(msg, 1450);
  return JSON.stringify({
    injectSteps: [{ systemMessage: { systemMessage: cappedMsg } }],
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
    process.stdout.write(buildSessionStartPayload(rawIn));
  } catch (_err) {
    process.stdout.write("{}");
  }
}
