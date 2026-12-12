# Changelog

All notable changes to **Socratic Agent Kit** are documented here.

## [2.1.1] - 2026-12-12

- **Windows + Node.js 20 test runner fix:** Switched `npm test` from `node --test test/*.test.mjs` to `node --test` so `cmd.exe` + Node 20 (which lacks native CLI glob expansion) discovers all test files identically across Windows, macOS, and Linux (Node 20/22/24).

## [2.1.0] - 2026-12-12

### Security & Reliability Hardening
- **`batch_search` read-only Git guard:** Blocked write-capable bypass flags on `git branch` / `git tag` (`-v <new>`, `-m`, `--track`, `--set-upstream`, `--edit-description`, `--annotate`, `--sign`) and `git diff --no-index`; fixed `fileType` filtering when `ripgrep` (`rg`) is installed and expanded supported extensions (`vue`, `svelte`, `sql`, `java`, `kt`, `cs`, `c`, `cpp`, `php`, `rb`, `sh`, `swift`, `dart`).
- **`apply_edits` atomicity & correctness:** Fixed drift recovery combined with `replaceAll: true` (now applies against the recovered window), composed multiple edit entries targeting the same file in sequence instead of overwriting earlier hunks, and added mid-batch disk rollback on I/O failure.
- **Process-tree timeout cleanup (POSIX & Windows):** Detached POSIX process groups (`process.kill(-pid, "SIGKILL")`) in `run_checks`, `apply_edits` inline `verify`, and `cleanroom` so timed-out subshells never leak orphan child processes.
- **`pre-push` & `audit` security gates:** Extracted shared [`engine/lib/security-rules.mjs`](./engine/lib/security-rules.mjs) with expanded detectors (Stripe live keys, Slack tokens, Discord webhooks, credentialed DB URIs); blocked newly-staged `.env`, `.env.*` (except example/sample/template), `.pem`, `.key`, `.p12`, `.pfx` BEFORE commit; expanded relative doc-link validation to nested `docs/**/*.md` and `CHANGELOG*.md` (ignoring fenced code blocks); added configurable `timeoutSec` (5..600s) to `cleanroom`.
- **`mcp-stdio` framing resilience:** Stripped stray leading `\r`/`\n` bytes before sniffing NDJSON vs `Content-Length` frames.

### Capabilities, Cross-Platform Evolution & Knowledge
- **Cross-platform `evolve` engine ([`engine/tools/evolve.mjs`](./engine/tools/evolve.mjs)):** Added `socratic_ops(action: "evolve")` / `node engine/cli.mjs evolve [--check]` (`npm run evolve` / `npm run evolve:check`) to enforce line budgets, unique `[UNI:*]` and `[ENV:*]` slugs, zero-leak scans, and `dist/PORTABLE-WEB-MASTER.md` compilation/staleness checks on Windows, macOS, and Linux.
- **Smarter `outliner` & Vietnamese-aware `recall`:** Added parent-scoped `Class.method` resolution in `findSymbolRange`, TypeScript typed/generic arrow functions, SQL CTEs (`WITH ... AS (`) & `ALTER TABLE`, removed deprecated `RegExp.$1`, and added diacritic-insensitive matching in `recall` (e.g. `"kiem thu"` matches `"kiểm thử"`).
- **Knowledge graduation:** Added `[UNI:ui-api-test-parity]`, `[UNI:manual-override-escape]`, `[ENV:windows-port-zombie]`, `[ENV:js-bigint-precision]`, and `[ENV:cascading-select-sync]` and recompiled [`dist/PORTABLE-WEB-MASTER.md`](./dist/PORTABLE-WEB-MASTER.md).
- **Cross-platform GitHub Actions CI:** Added [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) testing Ubuntu, Windows, and macOS on Node 20 & 22.

## [2.0.0] - 2026-12-12

- Initial release of zero-dependency Node.js >= 20 MCP server (`6` tools + `--cli` runner), cross-platform `cli.mjs`, `SessionStart` & `PreInvocation` anti-drift hooks, `recall` coordinate index, and Antigravity plugin packaging.
