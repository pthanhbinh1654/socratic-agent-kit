# Socratic Agent Kit — Operating & Fast Execution Rules

Operate under the **Socratic Master Prompt OS** (`MASTER.md`): maintain `.ai-memory/` (5 slots, `<1.200` tokens, cloaked in `.git/info/exclude`), apply 6 Socratic Axes (`04-DOMAIN-RULES.md`), obey the 3-Strike circuit breaker, and run deterministic `audit` / `cleanroom` / `pre-push` gates.

- **Antigravity Actions (`core/env/antigravity.md`):** On Google Antigravity sessions, read `core/env/antigravity.md` to invoke native tools directly (`research`/`browser` subagents, `run_workflow`, `schedule`, `ask_question`, `generative_ui`) and recommend user-only slash actions (`/plan /grill-me`, `/goal`, `/boost`, `/swarm`, `/btw`, `/compact`, `/automation`) at the exact right moment (never invoke `swarm` unprompted).

## Tool Routing Matrix (Minimize Turns, Token Quota & Cloud Latency)

| Task | Preferred Tool |
| :--- | :--- |
| `1–2` unknown files `<=800` lines, or known line slices | Built-in `read_file` (parallel, zero cloud safety check) |
| `1` file `>800` lines OR `>=3` files (symbol map/signatures) | `quick_outline` (`mode: "skeleton"` or `"outline"`) / `read_slices` |
| `>=2` `text`/`regex`/`symbol`/`glob`/`fuzzy`/read-only `git` queries | `batch_search` (pack same-turn queries; `<=8.8 KB`) |
| `>=2` hunks in 1 file, `>=2` files, or edit + inline `verify` | `apply_edits` (omit bounds on unique blocks; `bestEffort: true` for `>=3` files) |
| `>=2` non-interactive shell commands (or noisy `>10 KB` logs) | `run_checks` (`outputMode: "compact"` default; head-tail failure folding) |
| Memory bootstrap, shield, skeleton, digest, recall, audit, cleanroom, pre-push, evolve | `socratic_ops` (or `node "<MASTER_ROOT>/engine/cli.mjs" <action>`) |

## Context, KV-Cache & Image Hygiene

1. **Read `SessionStart` snapshot first** before running `ls` or `git status`. Unsure of a rule or post-`/compact`? Call `socratic_ops(action: "recall", query: "...")` instead of guessing or rescanning the repo.
2. **Smart image hygiene (`>150k` TTFT cliff):** In `<150k`-token sessions, `1–2` direct UI screenshots are fine; in `>150k` sessions or bulk multi-route QA/OCR audits, delegate screenshot inspection to a subagent returning **text-only** findings so prompt cache stays aligned.
3. **Inline cap & spill recovery:** Tools cap inline output at `<=8.8 KB`. When a `[Full output saved: <spillPath>]` notice appears, inspect only relevant slices via `read_file(StartLine, EndLine)`.
4. **Subagent / Swarm CLI fallback:** When MCP tools are not mounted in a subagent or swarm worker, run `node "<MASTER_ROOT>/engine/mcp-server.mjs" --cli <search|outline|slices|edit|check|ops> ...` (`--cli --help`).

## Quick Schemas (`ServerName: "socratic-agent-kit_kit"` / `mcp_socratic-agent-kit_kit_*`)

- `batch_search`: `{ cwd?, queries: [{ type: "text"|"regex"|"symbol"|"glob"|"fuzzy"|"git", pattern, path?, glob?, fileType?, outputMode?: "content"|"files_with_matches"|"count", caseSensitive?, contextLines?: 0..20, maxResults?: 1..200 }], maxChars?: 500..8800 }`
- `apply_edits`: `{ cwd?, edits: [{ path, hunks?: [{ target, replacement, startLine?, endLine?, replaceAll? }], create?: string, overwrite?: boolean }], dryRun?, bestEffort?, diff?, verify?: string, verifyTimeoutSec?: 1..45, maxVerifyChars?: 300..7500 }`
- `quick_outline`: `{ cwd?, paths: string[], mode?: "outline"|"skeleton", maxChars?: 1000..8800 }`
- `read_slices`: `{ cwd?, outlines?: string[], symbols?: string[], lineRanges?: string[], slices?: [{ path, ranges: [[start, end]] }], maxChars?: 1000..8800 }`
- `run_checks`: `{ cwd?, commands: [{ name?, command, cwd?, timeoutSec? }], concurrency?: 1..8, timeoutSec?: 1..120, outputMode?: "compact"|"full", failFast?: boolean, maxChars?: 500..8800 }`
- `socratic_ops`: `{ action: "bootstrap"|"shield"|"skeleton"|"digest"|"recall"|"audit"|"cleanroom"|"pre-push"|"evolve", projectDir?, query?, maxFiles?, testCommand?, timeoutSec?, scanGitHistory?, includeClaude?, checkOnly? }`
