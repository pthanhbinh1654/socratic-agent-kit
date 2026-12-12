import fs from "node:fs";
import path from "node:path";

export const EXCLUDED_DIRS = new Set([
  ".git",
  ".master",
  ".prompt-kit",
  ".ai-memory",
  ".agents",
  "node_modules",
  "vendor",
  "target",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  ".output",
  ".turbo",
  ".venv",
  "venv",
  "__pycache__",
  "coverage",
  ".nyc_output",
  ".cache",
  "logs",
  "tmp",
  "temp",
  "legacy",
  ".pytest_cache",
  ".vite",
  "playwright-report",
  "test-results",
]);

export const CODE_EXTENSIONS = new Set([
  ".ps1", ".psm1", ".py", ".pyw", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".go", ".rs", ".java", ".kt", ".kts", ".cs", ".cpp", ".cc", ".c", ".h", ".hpp",
  ".php", ".rb", ".swift", ".dart", ".lua", ".sql", ".sh", ".bash", ".zsh",
  ".vue", ".svelte", ".html", ".htm", ".css", ".scss", ".less",
]);

export const CONFIG_EXTENSIONS = new Set([
  ".json", ".jsonc", ".yaml", ".yml", ".toml", ".ini", ".conf", ".cfg", ".xml", ".env", ".cmd", ".bat",
]);

export const SKIP_SEARCH_FILES_RE = /^(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|Pipfile\.lock|composer\.lock)$|\.min\.(?:js|css|mjs|cjs)$|\.map$/i;

export function resolveRoot(cwd) {
  const target = cwd ? String(cwd) : process.cwd();
  const abs = path.resolve(target);
  if (!fs.existsSync(abs)) {
    throw new Error(`Workspace path does not exist: ${abs}`);
  }
  const st = fs.statSync(abs);
  if (!st.isDirectory()) {
    throw new Error(`Workspace path is not a directory: ${abs}`);
  }
  return fs.realpathSync(abs);
}

function resolveRealWithNonexistentTail(targetAbs) {
  const missingParts = [];
  let cursor = path.resolve(targetAbs);
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      throw new Error(`Cannot resolve path root for: ${targetAbs}`);
    }
    missingParts.unshift(path.basename(cursor));
    cursor = parent;
  }
  const realBase = fs.realpathSync(cursor);
  return missingParts.length > 0 ? path.join(realBase, ...missingParts) : realBase;
}

/**
 * Enforce strict workspace containment & symlink escape checks.
 * Blocks .git/ access unless allowGit=true.
 */
export function assertInsideRoot(root, relOrAbsPath, { allowGit = false } = {}) {
  if (typeof relOrAbsPath !== "string" || relOrAbsPath.trim() === "") {
    throw new Error("Path must be a non-empty string.");
  }
  const realRoot = resolveRoot(root);
  const candidate = path.isAbsolute(relOrAbsPath)
    ? path.resolve(relOrAbsPath)
    : path.resolve(realRoot, relOrAbsPath);

  const realCandidate = resolveRealWithNonexistentTail(candidate);
  const rel = path.relative(realRoot, realCandidate);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Path escapes workspace root: ${relOrAbsPath}`);
  }

  const normalizedRel = rel.split(path.sep).join("/");
  if (!allowGit) {
    const parts = normalizedRel.split("/").filter(Boolean);
    if (parts.includes(".git")) {
      throw new Error(`Access inside .git/ is blocked: ${relOrAbsPath}`);
    }
  }

  return { absPath: realCandidate, relPath: normalizedRel || "." };
}

export function isBinaryBuffer(buf) {
  const len = Math.min(buf.length, 8192);
  for (let i = 0; i < len; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

export function detectEol(text) {
  const idx = text.indexOf("\n");
  if (idx > 0 && text[idx - 1] === "\r") return "\r\n";
  return "\n";
}

function expandBraces(pattern) {
  const m = /\{([^{}]+)\}/.exec(pattern);
  if (!m) return [pattern];
  const prefix = pattern.slice(0, m.index);
  const suffix = pattern.slice(m.index + m[0].length);
  const out = [];
  for (const alt of m[1].split(",")) {
    for (const expanded of expandBraces(`${prefix}${alt}${suffix}`)) {
      out.push(expanded);
    }
  }
  return out;
}

/** Convert glob pattern (*, **, ?, {a,b}) into anchored RegExp on POSIX-slash paths. */
export function globToRegex(globPattern) {
  const variants = expandBraces(String(globPattern || "*").replace(/\\/g, "/"));
  const parts = variants.map((pat) => {
    let re = "^";
    for (let i = 0; i < pat.length; i++) {
      const ch = pat[i];
      if (ch === "*") {
        if (pat[i + 1] === "*") {
          if (pat[i + 2] === "/") {
            re += "(?:.*/)?";
            i += 2;
          } else {
            re += ".*";
            i += 1;
          }
        } else {
          re += "[^/]*";
        }
      } else if (ch === "?") {
        re += "[^/]";
      } else {
        re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
      }
    }
    re += "$";
    return re.slice(1, -1);
  });
  return new RegExp(`^(?:${parts.join("|")})$`, "i");
}

function isPythonVenvEnvDir(dirPath, name) {
  if (name !== "env") return false;
  return fs.existsSync(path.join(dirPath, "pyvenv.cfg"))
    || fs.existsSync(path.join(dirPath, "Scripts", "activate"))
    || fs.existsSync(path.join(dirPath, "bin", "activate"));
}

/**
 * Directory-pruning recursive workspace walk (never descends into node_modules/.git/venv).
 */
export function walkWorkspace(root, opts = {}) {
  const realRoot = resolveRoot(root);
  const startDir = opts.subDir ? assertInsideRoot(realRoot, opts.subDir).absPath : realRoot;
  const maxFiles = opts.maxFiles ?? 2500;
  const maxFileSize = opts.maxFileSize ?? 1048576;
  const ignoreDirs = opts.ignoreDirs ?? EXCLUDED_DIRS;
  const includeDotDirs = new Set(opts.includeDotDirs ?? []);
  const includeExts = opts.includeExts ?? null;
  const skipFilesRe = opts.skipFilesRe === undefined ? null : opts.skipFilesRe;

  const stStart = fs.statSync(startDir);
  if (stStart.isFile()) {
    const rel = path.relative(realRoot, startDir).split(path.sep).join("/");
    return [{ absPath: startDir, relPath: rel, size: stStart.size, mtimeMs: stStart.mtimeMs }];
  }

  const results = [];
  const stack = [startDir];

  while (stack.length > 0 && results.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_err) {
      continue;
    }

    for (const ent of entries) {
      if (results.length >= maxFiles) break;
      const full = path.join(dir, ent.name);

      if (ent.isSymbolicLink()) continue;

      if (ent.isDirectory()) {
        if ((ignoreDirs.has(ent.name) || isPythonVenvEnvDir(full, ent.name)) && !includeDotDirs.has(ent.name)) {
          continue;
        }
        stack.push(full);
        continue;
      }

      if (!ent.isFile()) continue;
      if (skipFilesRe && skipFilesRe.test(ent.name)) continue;

      const ext = path.extname(ent.name).toLowerCase();
      if (includeExts && !includeExts.has(ext) && !ent.name.startsWith(".env")) {
        continue;
      }

      let st;
      try {
        st = fs.statSync(full);
      } catch (_err) {
        continue;
      }
      if (maxFileSize > 0 && st.size > maxFileSize) continue;

      const relPath = path.relative(realRoot, full).split(path.sep).join("/");
      results.push({ absPath: full, relPath, size: st.size, mtimeMs: st.mtimeMs });
    }
  }

  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}
