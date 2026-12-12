import { spawn } from "node:child_process";
import { assertInsideRoot, resolveRoot } from "../lib/fs-safe.mjs";
import { DEFAULT_INLINE_MAX_BYTES, foldOutput, maybeSpill, normalizeTerminalOutput } from "../lib/output.mjs";

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
    } else {
      try { process.kill(-child.pid, "SIGKILL"); } catch (_err) { child.kill("SIGKILL"); }
    }
    return true;
  } catch (_err) {
    return false;
  }
}

function runOneCommand(root, spec, defaultTimeoutSec) {
  return new Promise((resolve) => {
    const cmdStr = typeof spec === "string" ? spec : spec.command;
    const name = (typeof spec === "object" && spec.name) ? String(spec.name) : cmdStr.slice(0, 48);
    let runCwd = root;
    try {
      if (typeof spec === "object" && spec.cwd) {
        runCwd = assertInsideRoot(root, spec.cwd, { allowGit: false }).absPath;
      }
    } catch (err) {
      resolve({ name, exitCode: 1, durationMs: 0, timedOut: false, output: err.message });
      return;
    }

    const timeoutMs = Math.min(Math.max(Number(spec?.timeoutSec || defaultTimeoutSec) || 45, 1), 120) * 1000;
    const env = { ...process.env };
    if (!("CI" in env) && !/^(?:CI=|set\s+"CI=|\$env:CI=)/i.test(cmdStr.trim())) {
      env.CI = "1";
    }

    const started = Date.now();
    const isWin = process.platform === "win32";
    const child = spawn(cmdStr, { cwd: runCwd, shell: true, env, windowsHide: true, detached: !isWin });
    const chunks = [];
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, timeoutMs);

    child.stdout?.on("data", (d) => chunks.push(d));
    child.stderr?.on("data", (d) => chunks.push(d));
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ name, exitCode: 1, durationMs: Date.now() - started, timedOut, output: err.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const raw = Buffer.concat(chunks).toString("utf8");
      const normalized = normalizeTerminalOutput(raw);
      resolve({
        name,
        exitCode: timedOut ? 124 : (code ?? 1),
        durationMs: Date.now() - started,
        timedOut,
        output: normalized,
      });
    });
  });
}

export async function handleRunChecks(args, defaultCwd) {
  const root = resolveRoot(args.cwd || defaultCwd);
  const commands = Array.isArray(args.commands) ? args.commands : [];
  if (commands.length < 1 || commands.length > 12) {
    throw new Error("'commands' must contain 1 to 12 items.");
  }

  const concurrency = Math.min(Math.max(Number(args.concurrency) || 4, 1), 8);
  const defaultTimeoutSec = Math.min(Math.max(Number(args.timeoutSec) || 45, 1), 120);
  const outputMode = args.outputMode === "full" ? "full" : "compact";
  const failFast = Boolean(args.failFast);
  const maxChars = Math.min(Math.max(Number(args.maxChars) || DEFAULT_INLINE_MAX_BYTES, 500), DEFAULT_INLINE_MAX_BYTES);

  const results = new Array(commands.length);
  let nextIdx = 0;
  let aborted = false;

  async function worker() {
    while (nextIdx < commands.length && !aborted) {
      const idx = nextIdx++;
      const res = await runOneCommand(root, commands[idx], defaultTimeoutSec);
      results[idx] = res;
      if (failFast && res.exitCode !== 0) {
        aborted = true;
      }
    }
  }

  const poolSize = Math.min(concurrency, commands.length);
  await Promise.all(Array.from({ length: poolSize }, () => worker()));

  const completed = results.filter(Boolean);
  const failedCount = completed.filter((r) => r.exitCode !== 0).length;
  const perFailBudget = failedCount > 0 ? Math.max(400, Math.floor((maxChars - 500) / failedCount)) : 1200;

  const lines = [];
  for (const r of completed) {
    const tag = r.exitCode === 0 ? "PASS" : r.timedOut ? "TIMEOUT" : "FAIL";
    const summaryLine = `[${tag}] ${r.name} (exit=${r.exitCode}, ${r.durationMs}ms)`;
    if (outputMode === "compact" && r.exitCode === 0) {
      lines.push(summaryLine);
    } else {
      const bodyBudget = r.exitCode === 0 ? Math.floor(maxChars / Math.max(1, completed.length)) : perFailBudget;
      const folded = foldOutput(r.output || "(no output)", bodyBudget, "head-tail");
      lines.push(`${summaryLine}\n${folded.text}`);
    }
  }

  if (aborted && completed.length < commands.length) {
    lines.push(`[ABORTED] ${commands.length - completed.length} remaining check(s) skipped due to failFast.`);
  }

  const header = `=== RUN CHECKS: ${completed.length - failedCount}/${completed.length} passed ===`;
  return maybeSpill("run_checks", `${header}\n${lines.join("\n")}`, maxChars, "head-tail");
}
