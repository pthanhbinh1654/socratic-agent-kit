import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { assertInsideRoot, detectEol, resolveRoot } from "../lib/fs-safe.mjs";
import { foldOutput, maybeSpill, normalizeTerminalOutput } from "../lib/output.mjs";

function toLf(text) {
  return String(text ?? "").replace(/\r\n/g, "\n");
}

function fromLf(text, eol) {
  return eol === "\r\n" ? text.replace(/\n/g, "\r\n") : text;
}

function lineNumberAtIndex(lfText, idx) {
  let line = 1;
  for (let i = 0; i < idx && i < lfText.length; i++) {
    if (lfText[i] === "\n") line++;
  }
  return line;
}

function getLineCharRange(lfText, startLine, endLine) {
  const lines = lfText.split("\n");
  const total = lines.length;
  const s = Math.max(1, Math.min(total, startLine ?? 1));
  const e = Math.max(s, Math.min(total, endLine ?? total));
  let startOffset = 0;
  for (let i = 0; i < s - 1; i++) startOffset += lines[i].length + 1;
  let endOffset = startOffset;
  for (let i = s - 1; i < e; i++) {
    endOffset += lines[i].length + (i < total - 1 ? 1 : 0);
  }
  return { startOffset, endOffset, totalLines: total };
}

function findAllOccurrences(haystack, needle, fromOffset = 0, toOffset = haystack.length) {
  const indices = [];
  if (!needle) return indices;
  let pos = haystack.indexOf(needle, fromOffset);
  while (pos !== -1 && pos + needle.length <= toOffset) {
    indices.push(pos);
    pos = haystack.indexOf(needle, pos + needle.length);
  }
  return indices;
}

function findClosestLineHint(lfText, targetLf) {
  const firstNonEmpty = targetLf.split("\n").map((l) => l.trim()).find((l) => l.length >= 4);
  if (!firstNonEmpty) return "target snippet did not match any lines";
  const lines = lfText.split("\n");
  const hits = [];
  const needle = firstNonEmpty.slice(0, 60);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(needle)) hits.push(i + 1);
    if (hits.length >= 5) break;
  }
  if (hits.length > 0) {
    return `closest anchor '${needle}' found near line(s): ${hits.join(", ")}`;
  }
  return `anchor '${needle}' not found in file`;
}

function applyHunksToContent(rawText, relPath, hunks) {
  const eol = detectEol(rawText);
  let lf = toLf(rawText);
  const notes = [];

  for (let idx = 0; idx < hunks.length; idx++) {
    const h = hunks[idx];
    if (typeof h.target !== "string" || h.target.length === 0) {
      throw new Error(`${relPath} hunk #${idx + 1}: 'target' must be a non-empty string.`);
    }
    if (typeof h.replacement !== "string") {
      throw new Error(`${relPath} hunk #${idx + 1}: 'replacement' must be a string.`);
    }
    const targetLf = toLf(h.target);
    const replLf = toLf(h.replacement);
    const hasBounds = Number.isInteger(h.startLine) || Number.isInteger(h.endLine);

    if (hasBounds) {
      const sLine = Number.isInteger(h.startLine) ? h.startLine : 1;
      const eLine = Number.isInteger(h.endLine) ? h.endLine : sLine + targetLf.split("\n").length + 5;
      const range = getLineCharRange(lf, sLine, eLine);
      let hits = findAllOccurrences(lf, targetLf, range.startOffset, range.endOffset);

      if (hits.length === 0) {
        const driftRange = getLineCharRange(lf, Math.max(1, sLine - 50), Math.min(range.totalLines, eLine + 50));
        const driftHits = findAllOccurrences(lf, targetLf, driftRange.startOffset, driftRange.endOffset);
        if (driftHits.length === 1) {
          hits = driftHits;
          notes.push(`hunk #${idx + 1} auto-recovered drift to L${lineNumberAtIndex(lf, hits[0])}`);
        } else if (driftHits.length > 1) {
          const hitLines = driftHits.map((p) => lineNumberAtIndex(lf, p)).join(", ");
          throw new Error(`${relPath} hunk #${idx + 1}: target not in L${sLine}-${eLine}, ambiguous within +-50 lines at L[${hitLines}].`);
        } else {
          const hint = findClosestLineHint(lf, targetLf);
          throw new Error(`${relPath} hunk #${idx + 1}: target not found near L${sLine}-${eLine} (${hint}).`);
        }
      }

      if (hits.length > 1 && !h.replaceAll) {
        const hitLines = hits.map((p) => lineNumberAtIndex(lf, p)).join(", ");
        throw new Error(`${relPath} hunk #${idx + 1}: matched ${hits.length} times in L${sLine}-${eLine} (L[${hitLines}]); narrow range or set replaceAll:true.`);
      }

      if (h.replaceAll) {
        const slice = lf.slice(range.startOffset, range.endOffset).split(targetLf).join(replLf);
        lf = lf.slice(0, range.startOffset) + slice + lf.slice(range.endOffset);
      } else {
        const pos = hits[0];
        lf = lf.slice(0, pos) + replLf + lf.slice(pos + targetLf.length);
      }
      continue;
    }

    const hits = findAllOccurrences(lf, targetLf);
    if (hits.length === 0) {
      const hint = findClosestLineHint(lf, targetLf);
      throw new Error(`${relPath} hunk #${idx + 1}: target not found (${hint}).`);
    }
    if (hits.length > 1 && !h.replaceAll) {
      const hitLines = hits.slice(0, 6).map((p) => lineNumberAtIndex(lf, p)).join(", ");
      throw new Error(`${relPath} hunk #${idx + 1}: ambiguous (${hits.length} matches at L[${hitLines}]); pass startLine/endLine or replaceAll:true.`);
    }
    lf = h.replaceAll
      ? lf.split(targetLf).join(replLf)
      : lf.slice(0, hits[0]) + replLf + lf.slice(hits[0] + targetLf.length);
  }

  return { nextRaw: fromLf(lf, eol), notes };
}

function buildCompactDiff(relPath, before, after) {
  const bLines = toLf(before).split("\n");
  const aLines = toLf(after).split("\n");
  const max = Math.max(bLines.length, aLines.length);
  const snippets = [];
  for (let i = 0; i < max && snippets.length < 18; i++) {
    if (bLines[i] !== aLines[i]) {
      if (i < bLines.length) snippets.push(`  - L${i + 1}: ${bLines[i].slice(0, 100)}`);
      if (i < aLines.length) snippets.push(`  + L${i + 1}: ${aLines[i].slice(0, 100)}`);
    }
  }
  return snippets.length > 0 ? `--- ${relPath}\n${snippets.join("\n")}` : `--- ${relPath} (no change)`;
}

function runInlineVerify(root, command, timeoutSec, maxVerifyChars) {
  return new Promise((resolve) => {
    const ms = Math.min(Math.max(Number(timeoutSec) || 30, 1), 45) * 1000;
    const env = { ...process.env };
    if (!("CI" in env) && !/^(?:CI=|set\s+"CI=|\$env:CI=)/i.test(command.trim())) {
      env.CI = "1";
    }
    const child = spawn(command, { cwd: root, shell: true, env, windowsHide: true });
    const chunks = [];
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      if (process.platform === "win32" && child.pid) {
        spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
      } else {
        child.kill("SIGKILL");
      }
    }, ms);

    child.stdout?.on("data", (d) => chunks.push(d));
    child.stderr?.on("data", (d) => chunks.push(d));
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ code: 1, text: `[verify spawn error] ${err.message}` });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const raw = normalizeTerminalOutput(Buffer.concat(chunks).toString("utf8"));
      const budget = Math.min(Math.max(Number(maxVerifyChars) || 3500, 300), 7500);
      const folded = foldOutput(raw || "(no output)", budget, "head-tail");
      const status = timedOut ? `TIMEOUT (${ms / 1000}s)` : `exit=${code ?? 1}`;
      resolve({ code: timedOut ? 124 : (code ?? 1), text: `[verify ${status}]\n${folded.text}` });
    });
  });
}

export async function handleApplyEdits(args, defaultCwd) {
  const root = resolveRoot(args.cwd || defaultCwd);
  let edits = args.edits;
  if (typeof edits === "string") {
    edits = JSON.parse(edits);
  }
  if (!Array.isArray(edits) || edits.length < 1 || edits.length > 50) {
    throw new Error("'edits' must be an array of 1 to 50 file entries.");
  }

  const dryRun = Boolean(args.dryRun);
  const bestEffort = Boolean(args.bestEffort);
  const wantDiff = Boolean(args.diff);
  const prepared = [];
  const failures = [];

  for (const item of edits) {
    try {
      const { absPath, relPath } = assertInsideRoot(root, item.path, { allowGit: false });
      const hasCreate = typeof item.create === "string";
      const hasHunks = Array.isArray(item.hunks) && item.hunks.length > 0;
      if (hasCreate === hasHunks) {
        throw new Error(`${relPath}: must provide either 'create' or non-empty 'hunks' (exclusively).`);
      }

      if (hasCreate) {
        const exists = fs.existsSync(absPath);
        if (exists && !item.overwrite) {
          throw new Error(`${relPath}: file already exists (pass overwrite:true to replace).`);
        }
        const before = exists ? fs.readFileSync(absPath, "utf8") : "";
        prepared.push({ absPath, relPath, op: exists ? "overwrite" : "create", before, after: item.create, notes: [] });
      } else {
        if (!fs.existsSync(absPath)) {
          throw new Error(`${relPath}: target file does not exist.`);
        }
        const before = fs.readFileSync(absPath, "utf8");
        const { nextRaw, notes } = applyHunksToContent(before, relPath, item.hunks);
        prepared.push({ absPath, relPath, op: `edited(${item.hunks.length})`, before, after: nextRaw, notes });
      }
    } catch (err) {
      if (!bestEffort) throw err;
      failures.push(`[FAIL] ${item?.path || "?"}: ${err.message}`);
    }
  }

  if (!dryRun) {
    for (const p of prepared) {
      fs.mkdirSync(path.dirname(p.absPath), { recursive: true });
      fs.writeFileSync(p.absPath, p.after, "utf8");
    }
  }

  const summary = prepared.map((p) => {
    const note = p.notes.length > 0 ? ` (${p.notes.join("; ")})` : "";
    return `[${dryRun ? "DRY-RUN" : "OK"}] ${p.relPath} [${p.op}]${note}`;
  });
  const sections = [...summary, ...failures];

  if (wantDiff && prepared.length > 0) {
    sections.push("", ...prepared.map((p) => buildCompactDiff(p.relPath, p.before, p.after)));
  }

  if (!dryRun && typeof args.verify === "string" && args.verify.trim() && prepared.length > 0) {
    const ver = await runInlineVerify(root, args.verify.trim(), args.verifyTimeoutSec, args.maxVerifyChars);
    sections.push("", ver.text);
  }

  return maybeSpill("apply_edits", sections.join("\n"), 8800, "head-tail");
}
