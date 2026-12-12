import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import {
  SKIP_SEARCH_FILES_RE,
  assertInsideRoot,
  globToRegex,
  isBinaryBuffer,
  resolveRoot,
  walkWorkspace,
} from "../lib/fs-safe.mjs";
import { extractOutline } from "../lib/outliner.mjs";
import { DEFAULT_INLINE_MAX_BYTES, foldOutput, maybeSpill } from "../lib/output.mjs";

const execFileAsync = promisify(execFile);

const ALLOWED_GIT_SUBCOMMANDS = new Set([
  "status", "diff", "log", "show", "branch", "rev-parse", "ls-files", "blame", "tag", "describe",
]);

const FORBIDDEN_GIT_FLAGS = new Set([
  "-d", "-D", "-m", "-M", "-f", "--force", "--delete", "--move", "--copy", "--edit", "-e",
  "-c", "-C", "--config", "--exec", "--upload-pack", "--receive-pack", "--ext-diff",
  "--output", "--amend", "--reset", "--set-upstream-to", "--set-upstream", "--unset-upstream",
  "--track", "--edit-description", "--no-index", "--annotate", "--message", "-F", "--file",
  "--sign", "--local-user", "-u", "-a", "-s",
]);

const READONLY_BRANCH_TAG_FLAGS = new Set([
  "-l", "--list", "-a", "--all", "-r", "--remotes", "-v", "-vv", "--verbose",
  "--show-current", "--merged", "--no-merged", "--contains", "--no-contains",
  "--points-at", "--sort", "-n", "--format", "--color", "--no-color",
  "--abbrev", "--no-abbrev", "--column", "--no-column", "--ignore-case", "-i",
]);

const BRANCH_TAG_VALUE_FLAGS = new Set(["-l", "--list", "--contains", "--no-contains", "--points-at", "--merged", "--no-merged", "--sort", "-n", "--format"]);

const FILE_TYPE_EXTS = {
  ts: [".ts", ".tsx", ".mts", ".cts"],
  js: [".js", ".jsx", ".mjs", ".cjs"],
  py: [".py", ".pyw"],
  go: [".go"],
  rs: [".rs"],
  ps1: [".ps1", ".psm1"],
  md: [".md", ".mdx"],
  json: [".json", ".jsonc"],
  yaml: [".yaml", ".yml"],
  css: [".css", ".scss", ".less"],
  html: [".html", ".htm", ".vue", ".svelte"],
  vue: [".vue"],
  svelte: [".svelte"],
  sql: [".sql"],
  java: [".java"],
  kt: [".kt", ".kts"],
  cs: [".cs"],
  c: [".c", ".h"],
  cpp: [".cpp", ".cc", ".hpp", ".h"],
  php: [".php"],
  rb: [".rb"],
  sh: [".sh", ".bash", ".zsh"],
  swift: [".swift"],
  dart: [".dart"],
};

let cachedHasRg = null;
function hasRipgrep() {
  if (cachedHasRg !== null) return cachedHasRg;
  try {
    execFileSync("rg", ["--version"], { stdio: "ignore", timeout: 1500 });
    cachedHasRg = true;
  } catch (_err) {
    cachedHasRg = false;
  }
  return cachedHasRg;
}

function splitShellArgs(raw) {
  const args = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) { args.push(cur); cur = ""; }
    } else {
      cur += ch;
    }
  }
  if (quote) throw new Error("Unclosed quote in git query pattern.");
  if (cur.length > 0) args.push(cur);
  return args;
}

function validateGitArgs(pattern) {
  const trimmed = String(pattern || "").trim();
  if (!trimmed) throw new Error("Empty git query pattern.");
  if (/[;&|`$<>]/.test(trimmed)) {
    throw new Error("Shell metacharacters are blocked in git query.");
  }
  const tokens = splitShellArgs(trimmed);
  const sub = tokens[0];
  if (!ALLOWED_GIT_SUBCOMMANDS.has(sub)) {
    throw new Error(`Git subcommand '${sub}' is not in the read-only allowlist.`);
  }
  let prevFlagAcceptsVal = false;
  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];
    const flagName = tok.split("=")[0];
    if ((sub === "branch" || sub === "tag") && tok.startsWith("-")) {
      if (!READONLY_BRANCH_TAG_FLAGS.has(flagName)) {
        throw new Error(`Unsafe git flag '${tok}' blocked on read-only '${sub}'.`);
      }
      prevFlagAcceptsVal = !tok.includes("=") && BRANCH_TAG_VALUE_FLAGS.has(flagName);
      continue;
    }
    if (FORBIDDEN_GIT_FLAGS.has(tok) || FORBIDDEN_GIT_FLAGS.has(flagName)) {
      throw new Error(`Unsafe git flag '${tok}' blocked in read-only git query.`);
    }
    if (tok.startsWith("--git-dir") || tok.startsWith("--work-tree") || tok.startsWith("--exec-path")) {
      throw new Error(`Unsafe git option '${tok}' blocked.`);
    }
    if (sub === "branch" || sub === "tag") {
      if (!prevFlagAcceptsVal) {
        throw new Error(`Positional arg '${tok}' blocked on '${sub}' (use --list <pattern> or no args).`);
      }
      prevFlagAcceptsVal = false;
    }
  }
  return tokens;
}

function buildSearchMatcher(q) {
  const flags = q.caseSensitive ? "g" : "gi";
  if (q.type === "regex") {
    return new RegExp(q.pattern, flags);
  }
  const escaped = q.pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, flags);
}

function getCandidateFiles(root, q) {
  let skipRe = SKIP_SEARCH_FILES_RE;
  if (q.path && /\.(lock|min\.(js|css|mjs|cjs)|map)$/i.test(q.path)) skipRe = null;
  if (q.glob && /(lock|min\.|map)/i.test(q.glob)) skipRe = null;

  let includeExts = null;
  if (q.fileType && FILE_TYPE_EXTS[q.fileType]) {
    includeExts = new Set(FILE_TYPE_EXTS[q.fileType]);
  }

  let files = walkWorkspace(root, {
    subDir: q.path,
    maxFiles: 2500,
    maxFileSize: 1024 * 1024,
    includeExts,
    skipFilesRe: skipRe,
  });

  if (q.glob) {
    const gRe = globToRegex(q.glob);
    files = files.filter((f) => gRe.test(f.relPath) || gRe.test(path.basename(f.relPath)));
  }
  return files;
}

async function runTextOrRegexRg(root, q, maxResults) {
  const searchTarget = q.path ? assertInsideRoot(root, q.path).relPath : ".";
  const args = ["--no-heading", "--color=never"];
  if (!q.caseSensitive) args.push("-i");
  if (q.type === "text") args.push("-F");
  if (q.outputMode === "files_with_matches") args.push("-l");
  else if (q.outputMode === "count") args.push("-c");
  else {
    args.push("-n");
    if (q.contextLines > 0) args.push("-C", String(Math.min(q.contextLines, 20)));
  }
  if (q.glob) args.push("-g", q.glob);
  if (q.fileType && FILE_TYPE_EXTS[q.fileType]) {
    for (const ext of FILE_TYPE_EXTS[q.fileType]) {
      args.push("-g", `*${ext}`);
    }
  }
  if (!q.glob && (!q.path || !/lock|\.min\.|\.map$/i.test(q.path))) {
    args.push("-g", "!package-lock.json", "-g", "!yarn.lock", "-g", "!pnpm-lock.yaml", "-g", "!Cargo.lock", "-g", "!*.min.*", "-g", "!*.map");
  }
  args.push("-g", "!.git/**", "-g", "!node_modules/**", "-g", "!.master/**", "-g", "!.ai-memory/**");
  args.push("--", q.pattern, searchTarget);

  try {
    const { stdout } = await execFileAsync("rg", args, { cwd: root, timeout: 10000, maxBuffer: 2 * 1024 * 1024 });
    const lines = stdout.replace(/\r\n/g, "\n").split("\n").filter(Boolean);
    const sliced = lines.slice(0, maxResults);
    if (lines.length > maxResults) sliced.push(`... (${lines.length - maxResults} more lines omitted)`);
    return sliced.join("\n") || "(no matches)";
  } catch (err) {
    if (err && err.code === 1) return "(no matches)";
    return runTextOrRegexNode(root, q, maxResults);
  }
}

function runTextOrRegexNode(root, q, maxResults) {
  const matcher = buildSearchMatcher(q);
  const files = getCandidateFiles(root, q);
  const mode = q.outputMode || "content";
  const ctx = Math.min(Math.max(q.contextLines || 0, 0), 20);
  const out = [];
  let hitCount = 0;

  for (const f of files) {
    if (hitCount >= maxResults) break;
    let buf;
    try { buf = fs.readFileSync(f.absPath); } catch (_err) { continue; }
    if (isBinaryBuffer(buf)) continue;
    const text = buf.toString("utf8");
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const matchedLines = [];

    for (let i = 0; i < lines.length; i++) {
      matcher.lastIndex = 0;
      if (matcher.test(lines[i])) {
        matchedLines.push(i);
      }
    }
    if (matchedLines.length === 0) continue;

    if (mode === "files_with_matches") {
      out.push(f.relPath);
      hitCount++;
    } else if (mode === "count") {
      out.push(`${f.relPath}:${matchedLines.length}`);
      hitCount++;
    } else {
      for (const idx of matchedLines) {
        if (hitCount >= maxResults) break;
        const start = Math.max(0, idx - ctx);
        const end = Math.min(lines.length - 1, idx + ctx);
        for (let k = start; k <= end; k++) {
          const sep = k === idx ? ":" : "-";
          out.push(`${f.relPath}${sep}${k + 1}${sep} ${lines[k].slice(0, 200)}`);
        }
        hitCount++;
      }
    }
  }
  return out.length > 0 ? out.join("\n") : "(no matches)";
}

function runSymbolSearch(root, q, maxResults) {
  const pat = q.pattern.trim();
  const re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), q.caseSensitive ? "" : "i");
  const files = getCandidateFiles(root, q);
  const defs = [];
  const refs = [];

  for (const f of files) {
    let buf;
    try { buf = fs.readFileSync(f.absPath); } catch (_err) { continue; }
    if (isBinaryBuffer(buf)) continue;
    const content = buf.toString("utf8");
    const outline = extractOutline(f.relPath, content, { mode: "outline", maxSymbols: 120 });
    for (const sym of outline.symbols) {
      if (re.test(sym.name)) {
        defs.push(`[def] ${f.relPath}:${sym.line} (${sym.kind}) ${sym.signature}`);
      }
    }
    if (defs.length < maxResults && refs.length < maxResults) {
      const lines = content.replace(/\r\n/g, "\n").split("\n");
      for (let i = 0; i < lines.length && refs.length < maxResults; i++) {
        if (re.test(lines[i])) {
          refs.push(`[ref] ${f.relPath}:${i + 1} ${lines[i].trim().slice(0, 140)}`);
        }
      }
    }
  }
  const combined = [...defs, ...refs].slice(0, maxResults);
  return combined.length > 0 ? combined.join("\n") : "(no matches)";
}

function scoreFuzzyPath(relPath, query) {
  const target = relPath.toLowerCase();
  const q = query.toLowerCase();
  let qi = 0;
  let score = 0;
  let streak = 0;
  for (let i = 0; i < target.length && qi < q.length; i++) {
    if (target[i] === q[qi]) {
      streak++;
      score += 2 + streak;
      if (i === 0 || target[i - 1] === "/" || target[i - 1] === "-" || target[i - 1] === "_") score += 3;
      qi++;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score - Math.floor(target.length * 0.05) : -1;
}

async function executeSingleQuery(root, q) {
  const maxResults = Math.min(Math.max(Number(q.maxResults) || 40, 1), 200);
  if (!q || typeof q.pattern !== "string" || q.pattern.trim() === "") {
    throw new Error("Query requires a non-empty 'pattern'.");
  }

  if (q.type === "git") {
    const argv = validateGitArgs(q.pattern);
    try {
      const { stdout, stderr } = await execFileAsync("git", argv, {
        cwd: root,
        timeout: 10000,
        maxBuffer: 2 * 1024 * 1024,
      });
      const combined = [stdout.trimEnd(), stderr.trimEnd()].filter(Boolean).join("\n");
      return combined || "(empty git output)";
    } catch (err) {
      return `[git error] ${err.stderr?.trim() || err.message}`;
    }
  }

  if (q.type === "glob") {
    const files = walkWorkspace(root, { subDir: q.path, maxFiles: 3000, maxFileSize: 0 });
    const gRe = globToRegex(q.pattern);
    const hits = files
      .filter((f) => gRe.test(f.relPath) || gRe.test(path.basename(f.relPath)))
      .slice(0, maxResults)
      .map((f) => f.relPath);
    return hits.length > 0 ? hits.join("\n") : "(no matches)";
  }

  if (q.type === "fuzzy") {
    const files = walkWorkspace(root, { subDir: q.path, maxFiles: 3000, maxFileSize: 0 });
    const scored = [];
    for (const f of files) {
      const s = scoreFuzzyPath(f.relPath, q.pattern.trim());
      if (s >= 0) scored.push({ relPath: f.relPath, score: s });
    }
    scored.sort((a, b) => b.score - a.score || a.relPath.localeCompare(b.relPath));
    const hits = scored.slice(0, maxResults).map((x) => x.relPath);
    return hits.length > 0 ? hits.join("\n") : "(no matches)";
  }

  if (q.type === "symbol") {
    return runSymbolSearch(root, q, maxResults);
  }

  if (q.type === "text" || q.type === "regex") {
    if (hasRipgrep()) {
      return runTextOrRegexRg(root, q, maxResults);
    }
    return runTextOrRegexNode(root, q, maxResults);
  }

  throw new Error(`Unsupported query type: ${q.type}`);
}

export async function handleBatchSearch(args, defaultCwd) {
  const root = resolveRoot(args.cwd || defaultCwd);
  const queries = Array.isArray(args.queries) ? args.queries : [];
  if (queries.length < 1 || queries.length > 20) {
    throw new Error("'queries' must be an array of 1 to 20 search items.");
  }

  const maxChars = Math.min(Math.max(Number(args.maxChars) || DEFAULT_INLINE_MAX_BYTES, 500), DEFAULT_INLINE_MAX_BYTES);
  const perQueryBudget = Math.max(400, Math.floor((maxChars - 200) / queries.length));

  const results = await Promise.all(
    queries.map(async (q, idx) => {
      try {
        const body = await executeSingleQuery(root, q);
        const folded = foldOutput(body, perQueryBudget, "head");
        return `## [${idx + 1}] ${q.type}: ${q.pattern}\n${folded.text}`;
      } catch (err) {
        return `## [${idx + 1}] ${q?.type || "unknown"}: ${q?.pattern || ""}\n[ERROR] ${err.message}`;
      }
    }),
  );

  const fullText = results.join("\n\n");
  return maybeSpill("batch_search", fullText, maxChars, "head");
}
