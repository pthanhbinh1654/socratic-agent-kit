#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleSocraticOps } from "./tools/toolkit.mjs";

const MASTER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const opts = {
    action: "audit",
    projectDir: process.cwd(),
    query: "",
    maxFiles: 40,
    testCommand: "",
    timeoutSec: 120,
    scanGitHistory: false,
    includeClaude: false,
    checkOnly: false,
    help: false,
  };

  let i = 0;
  if (argv[0] && !argv[0].startsWith("-")) {
    opts.action = argv[0];
    i = 1;
  }

  for (; i < argv.length; i++) {
    const a = argv[i];
    if ((a === "--project" || a === "-p" || a === "--cwd") && argv[i + 1]) opts.projectDir = argv[++i];
    else if ((a === "--query" || a === "-q") && argv[i + 1]) opts.query = argv[++i];
    else if (a === "--max-files" && argv[i + 1]) opts.maxFiles = Number(argv[++i]);
    else if (a === "--test-command" && argv[i + 1]) opts.testCommand = argv[++i];
    else if (a === "--timeout" && argv[i + 1]) opts.timeoutSec = Number(argv[++i]);
    else if (a === "--scan-git-history") opts.scanGitHistory = true;
    else if (a === "--include-claude") opts.includeClaude = true;
    else if (a === "--check") opts.checkOnly = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--action" && argv[i + 1]) opts.action = argv[++i];
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  console.log([
    "Socratic Agent Kit CLI (Zero-Dependency Node.js Engine)",
    "Usage: node engine/cli.mjs <bootstrap|shield|skeleton|digest|recall|audit|cleanroom|pre-push|evolve> [options]",
    "Options:",
    "  --project, -p <dir>     Target workspace directory (default: .)",
    "  --query, -q <text>      Search keyword for 'recall' action",
    "  --max-files <N>         Max files for skeleton (default: 40)",
    "  --test-command <cmd>    Command executed inside cleanroom sandbox",
    "  --timeout <sec>         Cleanroom command timeout in seconds (5..600, default: 120)",
    "  --scan-git-history      Also scan last 200 git commits in audit",
    "  --include-claude        Also create CLAUDE.md router during bootstrap",
    "  --check                 Verify budgets/slugs/bundle freshness without rewriting (evolve)",
  ].join("\n"));
  process.exit(0);
}

try {
  const res = await handleSocraticOps(opts, opts.projectDir, MASTER_ROOT);
  console.log(res.text);
  process.exit(res.ok ? 0 : (res.exitCode || 1));
} catch (err) {
  console.error(`[FAIL] ${err.message}`);
  process.exit(1);
}
