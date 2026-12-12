#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpStdioServer } from "./protocol/mcp-stdio.mjs";
import { handleApplyEdits } from "./tools/apply-edits.mjs";
import { handleBatchSearch } from "./tools/batch-search.mjs";
import { handleQuickOutline, handleReadSlices } from "./tools/read-slices.mjs";
import { handleRunChecks } from "./tools/run-checks.mjs";
import { handleSocraticOps } from "./tools/toolkit.mjs";

const MASTER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function createMcpServer(defaultCwd = process.cwd()) {
  const server = new McpStdioServer({ name: "socratic-agent-kit", version: "2.1.0" });

  // Fixed registration order preserves KV-cache prefix alignment across turns
  server.registerTool(
    {
      name: "batch_search",
      description: "Run 1-20 text, regex, symbol, glob, fuzzy, or read-only git queries concurrently (<=8.8KB).",
      inputSchema: {
        type: "object",
        properties: {
          cwd: { type: "string" },
          maxChars: { type: "integer", minimum: 500, maximum: 8800 },
          queries: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            items: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["text", "regex", "symbol", "glob", "fuzzy", "git"] },
                pattern: { type: "string" },
                path: { type: "string" },
                glob: { type: "string" },
                fileType: { type: "string" },
                outputMode: { type: "string", enum: ["content", "files_with_matches", "count"] },
                caseSensitive: { type: "boolean" },
                contextLines: { type: "integer", minimum: 0, maximum: 20 },
                maxResults: { type: "integer", minimum: 1, maximum: 200 },
              },
              required: ["type", "pattern"],
            },
          },
        },
        required: ["queries"],
      },
    },
    async (args) => ({ text: await handleBatchSearch(args, defaultCwd) }),
  );

  server.registerTool(
    {
      name: "apply_edits",
      description: "Apply atomic multi-hunk edits across 1-50 files (preserves CRLF, +-50 line drift recovery, optional inline verify).",
      inputSchema: {
        type: "object",
        properties: {
          cwd: { type: "string" },
          edits: {
            type: "array",
            minItems: 1,
            maxItems: 50,
            items: {
              type: "object",
              properties: {
                path: { type: "string" },
                create: { type: "string" },
                overwrite: { type: "boolean" },
                hunks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      target: { type: "string" },
                      replacement: { type: "string" },
                      startLine: { type: "integer" },
                      endLine: { type: "integer" },
                      replaceAll: { type: "boolean" },
                    },
                    required: ["target", "replacement"],
                  },
                },
              },
              required: ["path"],
            },
          },
          dryRun: { type: "boolean" },
          bestEffort: { type: "boolean" },
          diff: { type: "boolean" },
          verify: { type: "string" },
          verifyTimeoutSec: { type: "integer", minimum: 1, maximum: 45 },
          maxVerifyChars: { type: "integer", minimum: 300, maximum: 7500 },
        },
        required: ["edits"],
      },
    },
    async (args) => ({ text: await handleApplyEdits(args, defaultCwd) }),
  );

  server.registerTool(
    {
      name: "quick_outline",
      description: "Extract multi-language symbol outlines or signature skeletons across 1-40 files (<=8.8KB).",
      inputSchema: {
        type: "object",
        properties: {
          cwd: { type: "string" },
          paths: { type: "array", minItems: 1, maxItems: 40, items: { type: "string" } },
          mode: { type: "string", enum: ["outline", "skeleton"] },
          maxChars: { type: "integer", minimum: 1000, maximum: 8800 },
        },
        required: ["paths"],
      },
    },
    async (args) => ({ text: await handleQuickOutline(args, defaultCwd) }),
  );

  server.registerTool(
    {
      name: "read_slices",
      description: "Read targeted line ranges ('path:s-e'), named symbols ('path::sym'), and outlines in one call (<=8.8KB).",
      inputSchema: {
        type: "object",
        properties: {
          cwd: { type: "string" },
          outlines: { type: "array", items: { type: "string" } },
          symbols: { type: "array", items: { type: "string" } },
          lineRanges: { type: "array", items: { type: "string" } },
          slices: {
            type: "array",
            items: {
              type: "object",
              properties: {
                path: { type: "string" },
                ranges: { type: "array", items: { type: "array", items: { type: "integer" } } },
              },
              required: ["path", "ranges"],
            },
          },
          maxChars: { type: "integer", minimum: 1000, maximum: 8800 },
        },
      },
    },
    async (args) => ({ text: await handleReadSlices(args, defaultCwd) }),
  );

  server.registerTool(
    {
      name: "run_checks",
      description: "Run 1-12 build/lint/test commands concurrently with compact pass lines and head-tail failure folding.",
      inputSchema: {
        type: "object",
        properties: {
          cwd: { type: "string" },
          commands: {
            type: "array",
            minItems: 1,
            maxItems: 12,
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                command: { type: "string" },
                cwd: { type: "string" },
                timeoutSec: { type: "integer", minimum: 1, maximum: 120 },
              },
              required: ["command"],
            },
          },
          concurrency: { type: "integer", minimum: 1, maximum: 8 },
          timeoutSec: { type: "integer", minimum: 1, maximum: 120 },
          outputMode: { type: "string", enum: ["compact", "full"] },
          failFast: { type: "boolean" },
          maxChars: { type: "integer", minimum: 500, maximum: 8800 },
        },
        required: ["commands"],
      },
    },
    async (args) => ({ text: await handleRunChecks(args, defaultCwd) }),
  );

  server.registerTool(
    {
      name: "socratic_ops",
      description: "Run Socratic OS lifecycle & memory recall: bootstrap, shield, skeleton, digest, recall, audit, cleanroom, pre-push, evolve.",
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["bootstrap", "shield", "skeleton", "digest", "recall", "audit", "cleanroom", "pre-push", "evolve"] },
          projectDir: { type: "string" },
          query: { type: "string" },
          maxFiles: { type: "integer", minimum: 1, maximum: 120 },
          testCommand: { type: "string" },
          timeoutSec: { type: "integer", minimum: 5, maximum: 600 },
          scanGitHistory: { type: "boolean" },
          includeClaude: { type: "boolean" },
          checkOnly: { type: "boolean" },
        },
        required: ["action"],
      },
    },
    async (args) => {
      const res = await handleSocraticOps(args, defaultCwd, MASTER_ROOT);
      return { text: res.text, isError: !res.ok };
    },
  );

  return server;
}

function printCliHelp() {
  console.log([
    "socratic-agent-kit MCP & CLI runner",
    "Usage:",
    "  node engine/mcp-server.mjs                         (Start MCP Stdio Server)",
    "  node engine/mcp-server.mjs --cli <cmd> [options]",
    "Commands:",
    "  search [--cwd dir] [--path sub] [--text q] [--regex q] [--symbol q] [--glob q] [--fuzzy q] [--git q]",
    "  outline [--cwd dir] [--mode skeleton|outline] <file...>",
    "  slices [--cwd dir] [--line-range path:1-20] [--symbol path::sym] [--outline path]",
    "  edit [--cwd dir] [--dry-run] [--best-effort] [--diff] [--verify cmd] (--from-file edits.json | --stdin)",
    "  check [--cwd dir] [--compact|--full] [--concurrency N] <cmd1> [cmd2...]",
    "  ops <bootstrap|shield|skeleton|digest|recall|audit|cleanroom|pre-push|evolve> [--project dir] [--query q] [--check]",
  ].join("\n"));
}

async function runCliSubcommand(argv) {
  const rest = argv.filter((a) => a !== "--cli");
  const cmd = rest[0];
  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    printCliHelp();
    return 0;
  }

  let cwd = process.cwd();
  const positional = [];
  const queries = [];
  const lineRanges = [];
  const symbols = [];
  const outlines = [];
  let searchPath;
  let searchGlob;
  let mode = "outline";
  let outputMode = "compact";
  let concurrency = 4;
  let fromFile;
  let useStdin = false;
  let dryRun = false;
  let bestEffort = false;
  let diff = false;
  let verify;
  let testCommand;
  let timeoutSec = 120;
  let scanGitHistory = false;
  let includeClaude = false;
  let checkOnly = false;
  let maxFiles = 40;
  let opsQuery = "";

  for (let i = 1; i < rest.length; i++) {
    const a = rest[i];
    if ((a === "--cwd" || a === "--project") && rest[i + 1]) cwd = rest[++i];
    else if (a === "--path" && rest[i + 1]) searchPath = rest[++i];
    else if (a === "--glob-filter" && rest[i + 1]) searchGlob = rest[++i];
    else if (a === "--text" && rest[i + 1]) queries.push({ type: "text", pattern: rest[++i], path: searchPath, glob: searchGlob });
    else if (a === "--regex" && rest[i + 1]) queries.push({ type: "regex", pattern: rest[++i], path: searchPath, glob: searchGlob });
    else if (a === "--symbol" && rest[i + 1]) {
      const val = rest[++i];
      if (cmd === "slices") symbols.push(val);
      else queries.push({ type: "symbol", pattern: val, path: searchPath, glob: searchGlob });
    } else if (a === "--glob" && rest[i + 1]) queries.push({ type: "glob", pattern: rest[++i], path: searchPath });
    else if (a === "--fuzzy" && rest[i + 1]) queries.push({ type: "fuzzy", pattern: rest[++i], path: searchPath });
    else if (a === "--git" && rest[i + 1]) queries.push({ type: "git", pattern: rest[++i] });
    else if (a === "--line-range" && rest[i + 1]) lineRanges.push(rest[++i]);
    else if (a === "--outline" && rest[i + 1]) outlines.push(rest[++i]);
    else if (a === "--mode" && rest[i + 1]) mode = rest[++i];
    else if (a === "--full") outputMode = "full";
    else if (a === "--compact") outputMode = "compact";
    else if (a === "--concurrency" && rest[i + 1]) concurrency = Number(rest[++i]);
    else if ((a === "--from-file" || a === "--file") && rest[i + 1]) fromFile = rest[++i];
    else if (a === "--stdin") useStdin = true;
    else if (a === "--dry-run") dryRun = true;
    else if (a === "--best-effort") bestEffort = true;
    else if (a === "--diff") diff = true;
    else if (a === "--verify" && rest[i + 1]) verify = rest[++i];
    else if (a === "--test-command" && rest[i + 1]) testCommand = rest[++i];
    else if (a === "--timeout" && rest[i + 1]) timeoutSec = Number(rest[++i]);
    else if (a === "--scan-git-history") scanGitHistory = true;
    else if (a === "--include-claude") includeClaude = true;
    else if (a === "--check") checkOnly = true;
    else if (a === "--max-files" && rest[i + 1]) maxFiles = Number(rest[++i]);
    else if ((a === "--query" || a === "-q") && rest[i + 1]) opsQuery = rest[++i];
    else positional.push(a);
  }

  if (cmd === "search") {
    console.log(await handleBatchSearch({ cwd, queries }, cwd));
    return 0;
  }
  if (cmd === "outline") {
    console.log(await handleQuickOutline({ cwd, paths: positional, mode }, cwd));
    return 0;
  }
  if (cmd === "slices") {
    console.log(await handleReadSlices({ cwd, outlines, symbols, lineRanges }, cwd));
    return 0;
  }
  if (cmd === "edit") {
    const raw = fromFile ? fs.readFileSync(fromFile, "utf8") : (useStdin ? fs.readFileSync(0, "utf8") : "");
    if (!raw) throw new Error("Provide --from-file <edits.json> or --stdin.");
    const parsed = JSON.parse(raw);
    const edits = Array.isArray(parsed) ? parsed : parsed.edits;
    console.log(await handleApplyEdits({ cwd, edits, dryRun, bestEffort, diff, verify }, cwd));
    return 0;
  }
  if (cmd === "check") {
    const commands = positional.map((c) => ({ command: c }));
    console.log(await handleRunChecks({ cwd, commands, outputMode, concurrency }, cwd));
    return 0;
  }
  if (cmd === "ops") {
    const action = positional[0] || "audit";
    const res = await handleSocraticOps({ action, projectDir: cwd, query: opsQuery, maxFiles, testCommand, timeoutSec, scanGitHistory, includeClaude, checkOnly }, cwd, MASTER_ROOT);
    console.log(res.text);
    return res.ok ? 0 : (res.exitCode || 1);
  }
  throw new Error(`Unknown CLI subcommand: ${cmd}`);
}

const isEntrypoint = (() => {
  try {
    return process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch (_err) {
    return false;
  }
})();

if (isEntrypoint) {
  if (process.argv.includes("--cli")) {
    runCliSubcommand(process.argv.slice(2))
      .then((code) => { process.exitCode = code; })
      .catch((err) => { console.error(`[ERROR] ${err.message}`); process.exitCode = 1; });
  } else {
    const server = createMcpServer(process.cwd());
    await server.start(process.stdin, process.stdout);
  }
}
