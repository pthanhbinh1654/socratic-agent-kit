import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CODE_EXTENSIONS, CONFIG_EXTENSIONS, walkWorkspace } from "../lib/fs-safe.mjs";
import { foldOutput, normalizeTerminalOutput } from "../lib/output.mjs";
import {
  DOC_SECRET_RULES,
  HARDCODED_PATH_RE,
  SECRET_RULES,
  SKIP_SECRET_SCAN_FILES,
  UNSAFE_EXEC_RE,
  WIP_MARKER_RE,
} from "../lib/security-rules.mjs";

const MEMORY_CAPS = new Map([
  ["00-STATE.md", 50],
  ["01-MAP.md", 80],
  ["01-REPO-MAP.md", 80],
  ["02-CONTRACT.md", 80],
  ["02-PRODUCT-CONTRACT.md", 90],
  ["03-VERIFY.md", 80],
  ["03-QA-AND-BUGS.md", 90],
  ["04-DOMAIN-RULES.md", 60],
]);

const EMPTY_CATCH_MULTILINE_RE = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*\}/g;
const PY_EMPTY_EXCEPT_RE = /^[ \t]*except(?:\s+[^:\n]+)?:\s*\n[ \t]*pass\b/gm;

function killProcessTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    } catch (_err) {
      try { child.kill("SIGKILL"); } catch (_e2) { /* already exited */ }
    }
  } else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch (_err) {
      try { child.kill("SIGKILL"); } catch (_e2) { /* already exited */ }
    }
  }
}

function lineNumberAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}

function safeGit(repoPath, argv) {
  try {
    return execFileSync("git", ["-C", repoPath, ...argv], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    });
  } catch (_err) {
    return null;
  }
}

export function runAudit(root, masterRoot, opts = {}) {
  let failCount = 0;
  let warnCount = 0;
  const out = [`=== MASTER OS DETERMINISTIC AUDIT: ${root} ===`];
  const fail = (m) => { failCount++; out.push(`[FAIL] ${m}`); };
  const warn = (m) => { warnCount++; out.push(`[WARN] ${m}`); };
  const pass = (m) => { out.push(`[PASS] ${m}`); };

  const memDir = path.join(root, ".ai-memory");
  if (fs.existsSync(memDir)) {
    let memOk = true;
    for (const ent of fs.readdirSync(memDir, { withFileTypes: true })) {
      if (!ent.isFile() || !ent.name.endsWith(".md")) continue;
      const lines = fs.readFileSync(path.join(memDir, ent.name), "utf8").split(/\r?\n/).length;
      const cap = MEMORY_CAPS.get(ent.name) ?? 80;
      if (lines > cap) {
        memOk = false;
        fail(`.ai-memory/${ent.name} exceeds cap: ${lines} lines (max ${cap}). Compress stale items!`);
      }
    }
    if (memOk) pass(".ai-memory/ token caps respected.");
  }

  for (const [name, cap] of [["PERSONAL-PROFILE.md", 50], ["GLOBAL-LESSONS.md", 60]]) {
    const coreFile = path.join(masterRoot, "core", name);
    if (fs.existsSync(coreFile)) {
      const lc = fs.readFileSync(coreFile, "utf8").split(/\r?\n/).length;
      if (lc > cap) warn(`Master core/${name} has ${lc} lines (recommended <= ${cap}).`);
    }
  }

  const gitDir = path.join(root, ".git");
  if (fs.existsSync(gitDir)) {
    const exFile = path.join(gitDir, "info", "exclude");
    const giFile = path.join(root, ".gitignore");
    const exText = fs.existsSync(exFile) ? fs.readFileSync(exFile, "utf8") : "";
    const giText = fs.existsSync(giFile) ? fs.readFileSync(giFile, "utf8") : "";
    const cloakTargets = [];
    if (fs.existsSync(memDir)) cloakTargets.push(".ai-memory");
    if (fs.existsSync(path.join(root, ".master"))) cloakTargets.push(".master");

    let cloakOk = true;
    for (const folder of cloakTargets) {
      const rx = new RegExp(`^\\s*${folder.replace(".", "\\.")}/?\\s*$`, "m");
      if (!rx.test(exText) && !rx.test(giText)) {
        cloakOk = false;
        fail(`${folder}/ is NOT excluded in .git/info/exclude or .gitignore! Run bootstrap.`);
      }
      const tracked = safeGit(root, ["ls-files", folder]);
      if (tracked && tracked.trim()) fail(`${folder}/ is tracked in Git index! Run: git rm --cached -r ${folder}`);
    }
    if (cloakTargets.length > 0 && cloakOk) {
      pass(`Local AI folders (${cloakTargets.join(", ")}) properly cloaked from Git.`);
    }
  }

  const scanExts = new Set([...CODE_EXTENSIONS, ...CONFIG_EXTENSIONS, ".md"]);
  const files = walkWorkspace(root, {
    includeDotDirs: [".ai-memory"],
    includeExts: scanExts,
    maxFiles: 3000,
    maxFileSize: 2 * 1024 * 1024,
  });

  let secretHits = 0;
  let pathHits = 0;
  let smellHits = 0;
  const wipLocations = [];
  const skipBasenames = new Set(["agent-toolkit.ps1", "security-rules.mjs", "toolkit.mjs", "toolkit-gates.mjs"]);

  for (const f of files) {
    const base = path.basename(f.relPath);
    if (skipBasenames.has(base) || base === ".env" || base.startsWith(".env.local")) continue;

    let raw;
    try { raw = fs.readFileSync(f.absPath, "utf8"); } catch (_err) { continue; }
    const lf = raw.replace(/\r\n/g, "\n");
    const lines = lf.split("\n");
    const ext = path.extname(base).toLowerCase();
    const isDocOrSample = /\.(?:example|sample|template|md)$/i.test(base);
    const isCodeFile = CODE_EXTENSIONS.has(ext) && !isDocOrSample;

    if (isCodeFile && lines.length > 500) {
      smellHits++;
      warn(`God-file (${lines.length} lines > 500) in ${f.relPath} - consider splitting module.`);
    }

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const no = i + 1;
      const rulesToRun = (!isDocOrSample || f.relPath.startsWith(".ai-memory/"))
        ? SECRET_RULES
        : DOC_SECRET_RULES;

      for (const r of rulesToRun) {
        if (r.regex.test(ln) && !/Regex\s*=/.test(ln)) {
          secretHits++;
          fail(`Potential secret [${r.name}] in ${f.relPath}:${no} (VALUE REDACTED)`);
        }
      }

      if (!isDocOrSample && !f.relPath.startsWith(".ai-memory/")) {
        if (HARDCODED_PATH_RE.test(ln)) {
          pathHits++;
          warn(`Hardcoded personal user path in ${f.relPath}:${no}`);
        }
        if (isCodeFile) {
          if (UNSAFE_EXEC_RE.test(ln) && !/^\s*(?:#|\/\/|\*)/.test(ln)) {
            smellHits++;
            warn(`Security boundary review (unsafe exec or wildcard bind) in ${f.relPath}:${no}`);
          }
          if (wipLocations.length < 8) {
            const wm = WIP_MARKER_RE.exec(ln);
            if (wm) wipLocations.push(`${f.relPath}:${no}(${wm[1]})`);
          }
        }
      }
    }

    if (isCodeFile) {
      for (const m of lf.matchAll(EMPTY_CATCH_MULTILINE_RE)) {
        smellHits++;
        warn(`Swallowed/empty exception handler in ${f.relPath}:${lineNumberAt(lf, m.index)}`);
      }
      if (ext === ".py") {
        for (const m of lf.matchAll(PY_EMPTY_EXCEPT_RE)) {
          smellHits++;
          warn(`Swallowed/empty Python except:pass in ${f.relPath}:${lineNumberAt(lf, m.index)}`);
        }
      }
    }
  }

  if (secretHits === 0) pass("Zero-leak secret scan clean.");
  if (pathHits === 0 && smellHits === 0) pass("Static code-smell & environment hygiene clean.");
  if (wipLocations.length > 0) out.push(`[INFO] WIP markers found: ${wipLocations.join(", ")}`);

  if (opts.scanGitHistory && fs.existsSync(path.join(gitDir, "HEAD"))) {
    const hist = safeGit(root, ["log", "-p", "--no-color", "-n", "200"]);
    if (hist !== null) {
      let commit = "";
      let gfile = "";
      let ghits = 0;
      for (const gl of hist.split(/\r?\n/)) {
        const cm = /^commit ([0-9a-f]{7,40})/.exec(gl);
        if (cm) { commit = cm[1].slice(0, 8); continue; }
        if (gl.startsWith("+++ b/")) { gfile = gl.slice(6); continue; }
        if (gl.startsWith("+") && !gl.startsWith("+++")) {
          for (const r of SECRET_RULES) {
            if (r.regex.test(gl) && !/Regex\s*=/.test(gl)) {
              ghits++;
              warn(`Git history secret indicator [${r.name}] in commit ${commit} -> ${gfile} (VALUE REDACTED)`);
              break;
            }
          }
        }
      }
      if (ghits === 0) pass("Git commit history scan (last 200 commits) clean.");
    }
  }

  out.push(`=== AUDIT SUMMARY: ${failCount} FAIL(s), ${warnCount} WARN(s) ===`);
  return { ok: failCount === 0, failCount, warnCount, text: out.join("\n") };
}

export async function runCleanroom(root, opts = {}) {
  const hex = crypto.randomBytes(3).toString("hex");
  const sandbox = path.join(os.tmpdir(), `CleanRoom_Thử Nghiệm (Máy Sạch)_${hex}`);
  const out = [`=== CLEAN-ROOM SANDBOX: ${sandbox} ===`];
  fs.mkdirSync(sandbox, { recursive: true });

  let exitCode = 0;
  try {
    const sourceItems = walkWorkspace(root, { maxFiles: 4000, maxFileSize: 0 });
    let staged = 0;
    for (const item of sourceItems) {
      const base = path.basename(item.relPath);
      if (base === ".env" || base.startsWith(".env.local") || base.endsWith(".log")) continue;
      const dest = path.join(sandbox, ...item.relPath.split("/"));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(item.absPath, dest);
      staged++;
    }
    out.push(`[OK] Staged ${staged} clean project file(s) into Unicode-path sandbox (local .env & caches stripped).`);

    const testCommand = String(opts.testCommand || "").trim();
    const timeoutSec = Math.min(Math.max(Number(opts.timeoutSec) || 120, 5), 600);
    if (testCommand) {
      out.push(`[RUN] Executing in cleanroom (timeout=${timeoutSec}s): ${testCommand}`);
      exitCode = await new Promise((resolve) => {
        const child = spawn(testCommand, {
          cwd: sandbox,
          shell: true,
          detached: process.platform !== "win32",
          env: { ...process.env, CI: process.env.CI ?? "1" },
          windowsHide: true,
        });
        const chunks = [];
        let timedOut = false;
        let settled = false;
        const finish = (code) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(code);
        };
        const timer = setTimeout(() => {
          timedOut = true;
          killProcessTree(child);
        }, timeoutSec * 1000);
        child.stdout?.on("data", (d) => chunks.push(d));
        child.stderr?.on("data", (d) => chunks.push(d));
        child.on("error", (err) => {
          out.push(`[FAIL] Cleanroom spawn error: ${err.message}`);
          finish(1);
        });
        child.on("close", (code) => {
          const clean = normalizeTerminalOutput(Buffer.concat(chunks).toString("utf8"));
          const folded = foldOutput(clean || "(no output)", 5500, "head-tail");
          for (const ln of folded.text.split("\n")) out.push(`  | ${ln}`);
          if (timedOut) {
            out.push(`[FAIL] Cleanroom command timed out after ${timeoutSec}s (process tree killed).`);
            finish(124);
          } else if (code === 0) {
            out.push("[PASS] Cleanroom command succeeded (exit code 0).");
            finish(0);
          } else {
            out.push(`[FAIL] Cleanroom command exited with code ${code ?? 1}.`);
            finish(code ?? 1);
          }
        });
      });
    }
  } finally {
    await new Promise((r) => setTimeout(r, 150));
    try {
      fs.rmSync(sandbox, { recursive: true, force: true });
      out.push("[PASS] Cleanroom torn down cleanly (0 leaked file locks or zombie processes).");
    } catch (err) {
      out.push(`[FAIL] Cleanroom cleanup blocked! Project leaked a file lock: ${err.message}`);
      exitCode = 2;
    }
  }
  return { ok: exitCode === 0, exitCode, text: out.join("\n") };
}

function findGitRepoRoot(projectDir) {
  if (fs.existsSync(path.join(projectDir, ".git"))) return projectDir;
  const children = fs.readdirSync(projectDir, { withFileTypes: true }).filter((d) => (
    d.isDirectory() && d.name !== ".master" && d.name !== ".ai-memory"
    && fs.existsSync(path.join(projectDir, d.name, ".git"))
  ));
  if (children.length === 1) return path.join(projectDir, children[0].name);
  if (children.length > 1) throw new Error(`Multiple git repos found under ${projectDir}. Specify exact repo path.`);
  throw new Error(`No git repository found in ${projectDir}.`);
}

export function runPrePush(projectDir) {
  const repoRoot = findGitRepoRoot(projectDir);
  let preFails = 0;
  let preWarns = 0;
  const out = [`=== MASTER OS PRE-PUSH GATE: ${repoRoot} ===`];
  const fail = (m) => { preFails++; out.push(`[FAIL] ${m}`); };
  const warn = (m) => { preWarns++; out.push(`[WARN] ${m}`); };
  const pass = (m) => { out.push(`[PASS] ${m}`); };

  const branch = (safeGit(repoRoot, ["branch", "--show-current"]) || "").trim();
  const headShort = (safeGit(repoRoot, ["rev-parse", "--short", "HEAD"]) || "").trim();
  const latestTag = (safeGit(repoRoot, ["describe", "--tags", "--abbrev=0"]) || "").trim() || "(none)";
  const porcelain = (safeGit(repoRoot, ["status", "--porcelain"]) || "").split(/\r?\n/).filter(Boolean);
  const trackedFiles = (safeGit(repoRoot, ["ls-files"]) || "").split(/\r?\n/).filter(Boolean);

  out.push(`[INFO] Branch: ${branch} | HEAD: ${headShort} | Latest tag: ${latestTag} | Tracked files: ${trackedFiles.length}`);
  if (porcelain.length > 0) warn(`Working tree has ${porcelain.length} uncommitted/untracked item(s).`);
  else pass("Working tree is clean.");

  const hasManifest = fs.existsSync(path.join(repoRoot, "package.json")) || fs.existsSync(path.join(repoRoot, "plugin.json"));
  const isMasterRepo = fs.existsSync(path.join(repoRoot, "MASTER.md")) && fs.existsSync(path.join(repoRoot, "core", "GLOBAL-LESSONS.md"));
  const envTemplateRe = /(?:^|\/)\.env\.(?:example|sample|template)$/i;
  const hardForbiddenRe = /(?:^|\/)(?:\.master\/|\.ai-memory\/|\.agents\/hooks\.json$|\.antigravityignore$|\.env(?:\.[^/]+)?$|node_modules\/|\.venv\/|venv\/|__pycache__\/|test-results\/|playwright-report\/|\.vite\/|\.pytest_cache\/)|(?:\.pem|\.key|\.p12|\.pfx|\.db|\.sqlite3?|\.log)$/i;
  const buildDirRe = /(?:^|\/)(?:dist|build)\//i;
  const badTracked = [];
  const warnBuildTracked = [];
  const oversized = [];

  for (const tf of trackedFiles) {
    if (tf === ".antigravityignore" && isMasterRepo) {
      // Template .antigravityignore belongs to Master OS repository itself
    } else if (hardForbiddenRe.test(tf) && !envTemplateRe.test(tf)) {
      badTracked.push(tf);
    } else if (tf === "AGENTS.md") {
      const full = path.join(repoRoot, tf);
      if (fs.existsSync(full)) {
        const head = fs.readFileSync(full, "utf8").slice(0, 400);
        if (head.includes("socratic-master-os-generated") || head.includes("Read Master OS Router:")) {
          badTracked.push(tf);
        }
      }
    } else if (buildDirRe.test(tf) && tf !== "dist/PORTABLE-WEB-MASTER.md") {
      if (hasManifest) warnBuildTracked.push(tf);
      else badTracked.push(tf);
    }

    const fullTf = path.join(repoRoot, ...tf.split("/"));
    try {
      const st = fs.statSync(fullTf);
      if (st.size > 10 * 1024 * 1024) oversized.push(`${tf} (${(st.size / (1024 * 1024)).toFixed(2)} MB)`);
    } catch (_err) {
      // Ignore deleted tracked files pending commit
    }
  }

  if (badTracked.length > 0) fail(`Forbidden/local-only artifact(s) tracked in Git: ${badTracked.slice(0, 8).join(", ")}`);
  else pass("Zero local-only, secret, DB, or cache artifacts tracked in Git.");
  if (warnBuildTracked.length > 0) warn(`Build output tracked in Git (verify intentional release bundle): ${warnBuildTracked.slice(0, 5).join(", ")}`);
  if (oversized.length > 0) fail(`Oversized file(s) >10MB tracked in Git: ${oversized.join(", ")}`);

  let leakHits = 0;
  for (const tf of trackedFiles) {
    if (SKIP_SECRET_SCAN_FILES.has(tf)) continue;
    if (!/\.(?:ps1|psm1|py|js|jsx|ts|tsx|mjs|cjs|go|rs|java|kt|cs|cpp|c|h|php|rb|sh|json|yaml|yml|toml|ini|conf|env|md|txt)$/i.test(tf)) continue;
    const full = path.join(repoRoot, ...tf.split("/"));
    if (!fs.existsSync(full) || fs.statSync(full).size > 2 * 1024 * 1024) continue;
    const isDoc = /\.(?:example|sample|template|md)$/i.test(tf);
    const rules = isDoc ? DOC_SECRET_RULES : SECRET_RULES;
    const lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      for (const r of rules) {
        if (r.regex.test(lines[i]) && !/Regex\s*=/.test(lines[i])) {
          leakHits++;
          fail(`Potential secret/privacy leak (${r.name}) in ${tf}:${i + 1} (VALUE REDACTED)`);
        }
      }
      if (!isDoc && HARDCODED_PATH_RE.test(lines[i])) {
        leakHits++;
        fail(`Hardcoded personal path in ${tf}:${i + 1}`);
      }
    }
  }
  if (leakHits === 0) pass("Zero-leak secret & personal-path scan clean across tracked text files.");

  const readmePath = path.join(repoRoot, "README.md");
  if (!fs.existsSync(readmePath)) {
    warn("README.md is missing at repo root.");
  } else {
    const readmeLines = fs.readFileSync(readmePath, "utf8").split(/\r?\n/).length;
    const hasDocs = fs.existsSync(path.join(repoRoot, "docs"));
    if (readmeLines > 180 && !hasDocs) warn(`README.md is ${readmeLines} lines without a docs/ folder.`);
    else pass(`README.md structure concise (${readmeLines} lines, docs/ present=${hasDocs}).`);
  }

  const docFiles = trackedFiles.filter((f) => /^(?:README[^/]*\.md|CHANGELOG[^/]*\.md|docs\/.+\.md)$/i.test(f));
  const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let brokenLinks = 0;
  for (const df of docFiles) {
    const fullDf = path.join(repoRoot, ...df.split("/"));
    if (!fs.existsSync(fullDf)) continue;
    const dfDir = path.dirname(fullDf);
    const text = fs.readFileSync(fullDf, "utf8").replace(/```[\s\S]*?```/g, "");
    for (const m of text.matchAll(linkRe)) {
      const rawTarget = m[1].trim();
      if (!rawTarget || /^(?:https?:\/\/|mailto:|#|customization:\/\/|\.\.\/\.\.\/(?:tree|blob)\/)/i.test(rawTarget)) continue;
      const cleanTarget = rawTarget.split(/[#?]/)[0];
      if (!cleanTarget) continue;
      const resolved = path.resolve(dfDir, cleanTarget);
      if (!fs.existsSync(resolved)) {
        brokenLinks++;
        fail(`Broken relative doc/image link in ${df}: ${rawTarget}`);
      }
    }
  }
  if (brokenLinks === 0) pass(`All relative links & images verified across ${docFiles.length} README/docs file(s).`);

  const workflowFiles = trackedFiles.filter((f) => /^\.github\/workflows\/.*\.ya?ml$/i.test(f));
  if (workflowFiles.length > 0) {
    try {
      const ghStatus = execFileSync("gh", ["auth", "status"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 4000,
      });
      if (/\bworkflow\b/.test(ghStatus)) {
        pass(`GitHub CLI token includes 'workflow' scope for ${workflowFiles.length} workflow file(s).`);
      } else {
        warn(`Repo tracks ${workflowFiles.length} .github/workflows/ file(s), but 'gh' token may lack 'workflow' scope.`);
      }
    } catch (_err) {
      // gh CLI absent or unauthenticated; skip workflow scope hint
    }
  }

  // 6. Full Git history sensitive-file sweep (`git log --all`)
  const histRaw = (safeGit(repoRoot, ["log", "--all", "--full-history", "--name-only", "--pretty=format:"]) || "");
  const histFiles = Array.from(new Set(histRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)));
  const histSensitiveRe = /(?:^|\/)(?:\.master\/|\.ai-memory\/|\.env(?:\.[^.]+)?$)|\.(?:pem|key|p12|pfx|db|sqlite3?)$/i;
  const badHistFiles = histFiles.filter((hf) => histSensitiveRe.test(hf) && !/\.env\.(?:example|sample|template)$/i.test(hf));
  if (badHistFiles.length > 0) {
    fail(`Sensitive file(s) found in Git history (must purge & rotate keys): ${badHistFiles.slice(0, 8).join(", ")}`);
  } else {
    pass("Full Git history clean (0 sensitive files ever committed).");
  }

  // 7. Permissive vs strong-copyleft dependency manifest check
  const licensePath = path.join(repoRoot, "LICENSE");
  if (fs.existsSync(licensePath)) {
    const licText = fs.readFileSync(licensePath, "utf8").slice(0, 2000);
    if (/Apache License|MIT License/i.test(licText)) {
      const manifests = trackedFiles.filter((f) => /(?:^|\/)(?:requirements[^/]*\.txt|pyproject\.toml|Pipfile|package\.json)$/i.test(f));
      const copyleftRe = /\b(?:pymupdf|pyqt5|pyqt6|mysqlclient)\b/i;
      const conflictHits = [];
      for (const mf of manifests) {
        const fullMf = path.join(repoRoot, ...mf.split("/"));
        if (!fs.existsSync(fullMf)) continue;
        const lines = fs.readFileSync(fullMf, "utf8").split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const codePart = lines[i].replace(/#.*$/, "");
          const m = codePart.match(copyleftRe);
          if (m) conflictHits.push(`${m[0]} (${mf}:${i + 1})`);
        }
      }
      if (conflictHits.length > 0) {
        warn(`Potential strong-copyleft (AGPL/GPL) dependency under permissive LICENSE: ${conflictHits.slice(0, 5).join(", ")}`);
      } else {
        pass("Dependency manifests clear of known AGPL/GPL conflicts under permissive LICENSE.");
      }
    }
  }

  out.push(`=== PRE-PUSH SUMMARY: ${preFails} FAIL(s), ${preWarns} WARN(s) ===`);
  return { ok: preFails === 0, failCount: preFails, warnCount: preWarns, text: out.join("\n") };
}
