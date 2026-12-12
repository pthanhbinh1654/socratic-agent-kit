import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { handleApplyEdits } from "../engine/tools/apply-edits.mjs";
import { handleBatchSearch } from "../engine/tools/batch-search.mjs";
import { handleQuickOutline, handleReadSlices } from "../engine/tools/read-slices.mjs";
import { handleRunChecks } from "../engine/tools/run-checks.mjs";

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sak-tools-"));
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "src", "math.ts"),
    [
      "export class Calculator {",
      "  add(a: number, b: number) {",
      "    return a + b;",
      "  }",
      "}",
      "export function multiply(x: number, y: number) {",
      "  return x * y;",
      "}",
      "",
    ].join("\r\n"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(dir, "src", "greet.js"),
    "export function greetUser(name) {\n  return `Hello ${name}`;\n}\n",
    "utf8",
  );
  fs.writeFileSync(path.join(dir, "package-lock.json"), '{"name":"lock","token":"SHOULD_BE_SKIPPED"}\n', "utf8");
  execFileSync("git", ["-C", dir, "init", "-q"]);
  return dir;
}

test("batch_search runs mixed queries, skips lockfiles, and blocks unsafe git flags", async () => {
  const dir = makeWorkspace();
  try {
    const out = await handleBatchSearch({
      cwd: dir,
      queries: [
        { type: "text", pattern: "greetUser" },
        { type: "regex", pattern: "return [a-z] \\* [a-z]" },
        { type: "symbol", pattern: "Calculator" },
        { type: "glob", pattern: "src/*.ts" },
        { type: "fuzzy", pattern: "grtjs" },
        { type: "git", pattern: "status --short" },
        { type: "text", pattern: "SHOULD_BE_SKIPPED" },
        { type: "git", pattern: "branch -D main" },
        { type: "git", pattern: "log -c core.pager=echo" },
      ],
    }, dir);

    assert.ok(out.includes("src/greet.js"));
    assert.ok(out.includes("src/math.ts"));
    assert.ok(out.includes("[def] src/math.ts:1"));
    assert.ok(out.includes("## [7] text: SHOULD_BE_SKIPPED\n(no matches)"));
    assert.ok(out.includes("## [8] git: branch -D main\n[ERROR]"));
    assert.ok(out.includes("## [9] git: log -c core.pager=echo\n[ERROR]"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("apply_edits preserves CRLF, auto-recovers drift, rolls back atomically, and blocks escapes", async () => {
  const dir = makeWorkspace();
  try {
    // 1. Atomic rollback when second file fails
    await assert.rejects(
      () => handleApplyEdits({
        cwd: dir,
        edits: [
          { path: "src/greet.js", hunks: [{ target: "Hello", replacement: "Hi" }] },
          { path: "src/missing.js", hunks: [{ target: "x", replacement: "y" }] },
        ],
      }, dir),
      /does not exist/,
    );
    assert.ok(fs.readFileSync(path.join(dir, "src", "greet.js"), "utf8").includes("Hello"));

    // 2. Multi-file edit with CRLF preservation + drifted startLine + inline verify
    const res = await handleApplyEdits({
      cwd: dir,
      diff: true,
      edits: [
        {
          path: "src/math.ts",
          hunks: [{ target: "  return x * y;", replacement: "  return Number(x) * Number(y);", startLine: 1, endLine: 3 }],
        },
        {
          path: "src/new-mod.js",
          create: "export const ok = true;\n",
        },
      ],
      verify: "node -e \"console.log('verify-ok')\"",
    }, dir);

    assert.ok(res.includes("auto-recovered drift"));
    assert.ok(res.includes("[verify exit=0]\nverify-ok"));
    const mathRaw = fs.readFileSync(path.join(dir, "src", "math.ts"), "utf8");
    assert.ok(mathRaw.includes("\r\n"), "CRLF should be preserved");
    assert.ok(mathRaw.includes("Number(x) * Number(y)"));

    // 3. Path traversal and .git write rejection
    await assert.rejects(
      () => handleApplyEdits({ cwd: dir, edits: [{ path: "../escape.txt", create: "bad" }] }, dir),
      /escapes workspace root/,
    );
    await assert.rejects(
      () => handleApplyEdits({ cwd: dir, edits: [{ path: ".git/hooks/pre-commit", create: "bad" }] }, dir),
      /inside \.git\/ is blocked/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("quick_outline and read_slices return targeted slices and symbol bodies under cap", async () => {
  const dir = makeWorkspace();
  try {
    const outlined = await handleQuickOutline({ cwd: dir, paths: ["src/math.ts", "src/greet.js"], mode: "outline" }, dir);
    assert.ok(outlined.includes("Calculator"));
    assert.ok(outlined.includes("greetUser"));

    const sliced = await handleReadSlices({
      cwd: dir,
      symbols: ["src/math.ts::multiply"],
      lineRanges: ["src/greet.js:1-2"],
    }, dir);
    assert.ok(sliced.includes("# multiply"));
    assert.ok(sliced.includes("L6: export function multiply"));
    assert.ok(sliced.includes("L1: export function greetUser"));
    assert.ok(Buffer.byteLength(sliced, "utf8") <= 8800);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("run_checks runs concurrently, folds failures head-tail, and enforces timeouts", async () => {
  const dir = makeWorkspace();
  try {
    const out = await handleRunChecks({
      cwd: dir,
      concurrency: 3,
      outputMode: "compact",
      commands: [
        { name: "pass-check", command: "node -e \"console.log('noise line '.repeat(400))\"" },
        {
          name: "fail-check",
          command: "node -e \"console.log('HEAD_START'); for(let i=0;i<250;i++) console.log('mid '+i); console.error('TAIL_ASSERTION_FAIL'); process.exit(2)\"",
        },
        { name: "timeout-check", command: "node -e \"setTimeout(() => {}, 5000)\"", timeoutSec: 1 },
      ],
    }, dir);

    assert.ok(out.includes("[PASS] pass-check"));
    assert.ok(!out.includes("noise line"), "Compact pass should omit noisy stdout");
    assert.ok(out.includes("[FAIL] fail-check (exit=2"));
    assert.ok(out.includes("HEAD_START"));
    assert.ok(out.includes("TAIL_ASSERTION_FAIL"));
    assert.ok(out.includes("[TIMEOUT] timeout-check"));
    assert.ok(Buffer.byteLength(out, "utf8") <= 8800);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("batch_search honors fileType under rg and blocks write-capable git branch/tag/diff bypasses", async () => {
  const dir = makeWorkspace();
  try {
    const out = await handleBatchSearch({
      cwd: dir,
      queries: [
        { type: "text", pattern: "export", fileType: "ts" },
        { type: "git", pattern: "branch -v evil-branch" },
        { type: "git", pattern: "tag -m release v9.9.9" },
        { type: "git", pattern: "diff --no-index src/math.ts src/greet.js" },
        { type: "git", pattern: "branch --list" },
        { type: "git", pattern: "tag -l" },
      ],
    }, dir);

    const q1 = out.split("## [2]")[0];
    assert.ok(q1.includes("src/math.ts"));
    assert.ok(!q1.includes("src/greet.js"), "fileType='ts' must exclude .js files");
    assert.ok(out.includes("## [2] git: branch -v evil-branch\n[ERROR]"));
    assert.ok(out.includes("## [3] git: tag -m release v9.9.9\n[ERROR]"));
    assert.ok(out.includes("## [4] git: diff --no-index src/math.ts src/greet.js\n[ERROR]"));
    assert.ok(!out.includes("## [5] git: branch --list\n[ERROR]"));
    assert.ok(!out.includes("## [6] git: tag -l\n[ERROR]"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("apply_edits composes multiple same-file entries and handles drift recovery with replaceAll", async () => {
  const dir = makeWorkspace();
  try {
    const pad = Array.from({ length: 10 }, (_, i) => `// pad ${i + 1}`).join("\n");
    fs.writeFileSync(
      path.join(dir, "src", "multi.js"),
      `${pad}\nconst a = "OLD_TOK";\nconst b = "OLD_TOK";\n`,
      "utf8",
    );

    const res = await handleApplyEdits({
      cwd: dir,
      edits: [
        {
          path: "src/multi.js",
          hunks: [{ target: "OLD_TOK", replacement: "NEW_TOK", startLine: 1, endLine: 2, replaceAll: true }],
        },
        { path: "src/greet.js", hunks: [{ target: "Hello", replacement: "Xin chao" }] },
        { path: "src/greet.js", hunks: [{ target: "greetUser", replacement: "welcomeUser" }] },
      ],
    }, dir);

    assert.ok(res.includes("auto-recovered drift"));
    const multiAfter = fs.readFileSync(path.join(dir, "src", "multi.js"), "utf8");
    assert.equal((multiAfter.match(/NEW_TOK/g) || []).length, 2, "Both occurrences must be replaced after drift recovery");
    assert.ok(!multiAfter.includes("OLD_TOK"));

    const greetAfter = fs.readFileSync(path.join(dir, "src", "greet.js"), "utf8");
    assert.ok(greetAfter.includes("welcomeUser"));
    assert.ok(greetAfter.includes("Xin chao"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
