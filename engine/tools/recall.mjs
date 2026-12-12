import fs from "node:fs";
import path from "node:path";
import { foldOutput } from "../lib/output.mjs";

function readLinesSafe(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    return fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
  } catch (_err) {
    return [];
  }
}

function collectTierFiles(root, masterRoot) {
  const sources = [];

  const memDir = path.join(root, ".ai-memory");
  if (fs.existsSync(memDir)) {
    const memFiles = fs.readdirSync(memDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith(".md"))
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const f of memFiles) {
      sources.push({ tier: 1, relPath: `.ai-memory/${f.name}`, absPath: path.join(memDir, f.name) });
    }
  }

  for (const rel of ["core/PERSONAL-PROFILE.md", "core/GLOBAL-LESSONS.md"]) {
    const abs = path.join(masterRoot, ...rel.split("/"));
    if (fs.existsSync(abs)) sources.push({ tier: 2, relPath: `.master/${rel}`, absPath: abs });
  }

  const envDir = path.join(masterRoot, "core", "env");
  if (fs.existsSync(envDir)) {
    const envFiles = fs.readdirSync(envDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith(".md"))
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const f of envFiles) {
      sources.push({ tier: 2, relPath: `.master/core/env/${f.name}`, absPath: path.join(envDir, f.name) });
    }
  }

  const masterMd = path.join(masterRoot, "MASTER.md");
  if (fs.existsSync(masterMd)) sources.push({ tier: 3, relPath: ".master/MASTER.md", absPath: masterMd });

  const skillsDir = path.join(masterRoot, "skills");
  if (fs.existsSync(skillsDir)) {
    const skillDirs = fs.readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const sd of skillDirs) {
      const sk = path.join(skillsDir, sd.name, "SKILL.md");
      if (fs.existsSync(sk)) sources.push({ tier: 3, relPath: `.master/skills/${sd.name}/SKILL.md`, absPath: sk });
    }
  }

  return sources;
}

function buildCoordinateIndex(root, masterRoot, sources, notice = "") {
  const out = [`=== SOCRATIC MEMORY COORDINATE INDEX ===`, `Master Root: ${masterRoot}`, `Project Root: ${root}`];
  if (notice) out.push(notice);

  const memSources = sources.filter((s) => s.tier === 1);
  out.push("", "## 1. Project Memory (.ai-memory/)");
  if (memSources.length === 0) {
    out.push("  (not initialized — run bootstrap)");
  } else {
    for (const ms of memSources) {
      const lines = readLinesSafe(ms.absPath);
      out.push(`  - ${ms.relPath} (${lines.length}L)`);
      if (ms.relPath.endsWith("00-STATE.md")) {
        const focus = lines.filter((l) => /DANG LAM|ĐANG LÀM|^\s*1\.\s+/.test(l)).slice(0, 3);
        for (const fl of focus) out.push(`      ${fl.trim().slice(0, 120)}`);
      }
    }
  }

  const envSources = sources.filter((s) => s.relPath.includes("/core/env/"));
  out.push("", "## 2. Platform Packs (core/env/)");
  out.push(`  ${envSources.map((e) => path.basename(e.relPath)).join(", ") || "(none)"}`);

  const lessons = readLinesSafe(path.join(masterRoot, "core", "GLOBAL-LESSONS.md"));
  const slugs = [];
  for (const ln of lessons) {
    const m = /\[UNI:([a-z0-9-]+)\]/i.exec(ln);
    if (m) slugs.push(m[1]);
  }
  out.push("", `## 3. Global Lesson Slugs (${slugs.length})`);
  out.push(`  ${slugs.join(", ")}`);

  const skillSources = sources.filter((s) => s.relPath.endsWith("SKILL.md"));
  out.push("", "## 4. Skills");
  for (const sk of skillSources) out.push(`  - ${sk.relPath}`);

  out.push("", "Tip: Pass `query` (e.g. `recall --query \"pre-push\"`) to pull exact matching rules.");
  return foldOutput(out.join("\n"), 3000, "head").text;
}

function foldText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function runRecall(root, masterRoot, rawQuery = "") {
  const query = String(rawQuery ?? "").trim();
  const sources = collectTierFiles(root, masterRoot);
  if (!query) {
    return { ok: true, text: buildCoordinateIndex(root, masterRoot, sources) };
  }

  const qLower = query.toLowerCase();
  const qFolded = foldText(query);
  const tokens = Array.from(new Set(qLower.split(/[\s,;|/]+/).filter((t) => t.length >= 2)));
  if (tokens.length === 0) tokens.push(qLower);
  const foldedTokens = tokens.map((t) => foldText(t));

  const hits = [];
  for (const src of sources) {
    const lines = readLinesSafe(src.absPath);
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const trimmed = ln.trim();
      if (!trimmed || trimmed === "---") continue;
      const lower = trimmed.toLowerCase();
      const folded = foldText(trimmed);

      let score = 0;
      if (lower.includes(qLower)) score += 6;
      else if (folded.includes(qFolded)) score += 5;
      for (let t = 0; t < tokens.length; t++) {
        if (lower.includes(tokens[t])) score += 2;
        else if (foldedTokens[t] && folded.includes(foldedTokens[t])) score += 1.5;
      }
      if (score === 0) continue;

      if (src.tier === 1) score += 3;
      if (/\[(UNI|ENV):[a-z0-9-]+\]/i.test(trimmed)) score += 4;
      if (trimmed.startsWith("#")) score += 1;

      hits.push({
        score,
        tier: src.tier,
        ref: `${src.relPath}:L${i + 1}`,
        text: trimmed.slice(0, 220),
      });
    }
  }

  if (hits.length === 0) {
    return {
      ok: true,
      text: buildCoordinateIndex(root, masterRoot, sources, `[INFO] No direct match for '${query}'. Showing coordinate index:`),
    };
  }

  hits.sort((a, b) => b.score - a.score || a.tier - b.tier);
  const top = hits.slice(0, 15).map((h) => `- [${h.ref}] ${h.text}`);
  const header = `=== SOCRATIC RECALL ('${query}', ${Math.min(hits.length, 15)}/${hits.length} matches) ===`;
  return { ok: true, text: foldOutput(`${header}\n${top.join("\n")}`, 3200, "head").text };
}
