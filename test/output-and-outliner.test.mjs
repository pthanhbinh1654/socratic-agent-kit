import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { extractOutline, findSymbolRange } from "../engine/lib/outliner.mjs";
import {
  foldOutput,
  maybeSpill,
  normalizeTerminalOutput,
  sliceUtf8Bytes,
  sliceUtf8BytesTail,
  stripAnsi,
} from "../engine/lib/output.mjs";

test("stripAnsi and normalizeTerminalOutput collapse ANSI and spinner overwrites", () => {
  assert.equal(stripAnsi("\x1b[32mPASS\x1b[0m ok"), "PASS ok");
  const raw = "step 1\rstep 2\r\x1b[2Kdone!\n\x1b[31mError line\x1b[0m\n\r\x1b[2K\n";
  assert.equal(normalizeTerminalOutput(raw), "done!\nError line");
});

test("sliceUtf8Bytes and sliceUtf8BytesTail preserve Vietnamese and emoji codepoints", () => {
  const text = "Xin chào Việt Nam 🚀 Kiểm thử ký tự đa byte!";
  for (let limit = 1; limit <= Buffer.byteLength(text, "utf8") + 2; limit++) {
    const head = sliceUtf8Bytes(text, limit);
    const tail = sliceUtf8BytesTail(text, limit);
    assert.ok(Buffer.byteLength(head, "utf8") <= limit);
    assert.ok(Buffer.byteLength(tail, "utf8") <= limit);
    assert.ok(!head.includes("\uFFFD"), `Invalid head replacement char at limit ${limit}`);
    assert.ok(!tail.includes("\uFFFD"), `Invalid tail replacement char at limit ${limit}`);
  }
});

test("foldOutput head-tail preserves start and bottom failure lines within cap", () => {
  const middle = Array.from({ length: 300 }, (_, i) => `log line ${i + 1}: running intermediate checks...`).join("\n");
  const big = `=== BUILD START ===\n${middle}\nFATAL ERROR: Test failed at bottom line 999`;
  const folded = foldOutput(big, 1200, "head-tail");
  assert.equal(folded.truncated, true);
  assert.ok(Buffer.byteLength(folded.text, "utf8") <= 1200);
  assert.ok(folded.text.includes("=== BUILD START ==="));
  assert.ok(folded.text.includes("FATAL ERROR: Test failed at bottom line 999"));
});

test("maybeSpill writes spill file when exceeding maxBytes and stays within inline limit", () => {
  const big = "header\n" + "x".repeat(4000) + "\ntail-marker";
  const res = maybeSpill("test_tool", big, 900, "head-tail");
  assert.ok(Buffer.byteLength(res, "utf8") <= 900);
  const m = /\[Full output saved: ([^\s\]]+)/.exec(res);
  assert.ok(m, "Expected spill path pointer in inline output");
  const spillPath = m[1];
  assert.ok(fs.existsSync(spillPath));
  assert.equal(fs.readFileSync(spillPath, "utf8"), big);
  fs.rmSync(spillPath, { force: true });
});

test("extractOutline and findSymbolRange across multiple languages", () => {
  const samples = [
    ["app.ts", "export class AuthService {\n  async verify(token: string) {\n    return Boolean(token);\n  }\n}\nexport const helper = (x: number) => {\n  return x + 1;\n};", ["AuthService", "verify", "helper"]],
    ["worker.py", "class JobRunner:\n    def run(self, task):\n        return task\n\nasync def bootstrap():\n    return True\n", ["JobRunner", "run", "bootstrap"]],
    ["main.go", "type Config struct {\n  Port int\n}\nfunc StartServer(c Config) error {\n  return nil\n}\n", ["Config", "StartServer"]],
    ["lib.rs", "pub struct Engine {\n  id: u32,\n}\npub fn boot() -> bool {\n  true\n}\n", ["Engine", "boot"]],
    ["run.ps1", "function Invoke-Task {\n  param($Name)\n  Write-Output $Name\n}\n", ["Invoke-Task"]],
    ["App.vue", "<template><div>Hi</div></template>\n<script setup>\nfunction onSave() {\n  return 1;\n}\n</script>\n", ["template", "script", "onSave"]],
    ["schema.sql", "CREATE TABLE users (\n  id INT PRIMARY KEY\n);\n", ["users"]],
    ["pkg.json", '{\n  "name": "demo",\n  "scripts": {\n    "test": "node --test"\n  }\n}', ["name", "scripts"]],
    ["cfg.yml", "version: 2\nservices:\n  api: true\n", ["version", "services"]],
    ["DOC.md", "# Title\nIntro\n## Details\nBody\n", ["Title", "Details"]],
  ];

  for (const [file, code, expectedNames] of samples) {
    const out = extractOutline(file, code, { mode: "outline" });
    const names = out.symbols.map((s) => s.name);
    for (const exp of expectedNames) {
      assert.ok(names.includes(exp), `Expected symbol '${exp}' in ${file}, got [${names.join(", ")}]`);
    }
    assert.ok(out.symbols.every((s) => s.line >= 1), `Expected 1-based lines in ${file}`);
  }

  const tsSkel = extractOutline("app.ts", samples[0][1], { mode: "skeleton" });
  assert.equal(tsSkel.mode, "skeleton");
  const range = findSymbolRange("app.ts", samples[0][1], "AuthService.verify");
  assert.ok(range);
  assert.equal(range.startLine, 2);
  assert.equal(range.endLine, 4);
});

test("outliner scopes Class.method to parent class and extracts typed TS arrows & SQL CTEs", () => {
  const tsCode = [
    "export class ClassA {",
    "  render() {",
    "    return 'A';",
    "  }",
    "}",
    "export class ClassB {",
    "  render() {",
    "    return 'B';",
    "  }",
    "}",
    "export const fetchMap = <T>(id: string, cfg: Record<string, T>): Promise<T> => {",
    "  return Promise.resolve(cfg[id]);",
    "};",
  ].join("\n");

  const tsOut = extractOutline("service.ts", tsCode, { mode: "outline" });
  const tsNames = tsOut.symbols.map((s) => s.name);
  assert.ok(tsNames.includes("fetchMap"), `Expected typed arrow 'fetchMap', got [${tsNames.join(", ")}]`);

  const rangeB = findSymbolRange("service.ts", tsCode, "ClassB.render");
  assert.ok(rangeB);
  assert.equal(rangeB.startLine, 7, "ClassB.render must resolve inside ClassB, not ClassA");
  assert.equal(rangeB.endLine, 9);

  const sqlCode = [
    "WITH stg_orders AS (",
    "  SELECT id, amount FROM raw_orders",
    "),",
    ", fct_sales AS (",
    "  SELECT id, amount * 2 AS net FROM stg_orders",
    ")",
    "SELECT * FROM fct_sales;",
    "ALTER TABLE raw_orders ADD COLUMN note TEXT;",
  ].join("\n");
  const sqlOut = extractOutline("fct_sales.sql", sqlCode, { mode: "outline" });
  const sqlNames = sqlOut.symbols.map((s) => s.name);
  assert.ok(sqlNames.includes("stg_orders"));
  assert.ok(sqlNames.includes("fct_sales"));
  assert.ok(sqlNames.includes("raw_orders"));
  const cteRange = findSymbolRange("fct_sales.sql", sqlCode, "stg_orders");
  assert.equal(cteRange.startLine, 1);
  assert.equal(cteRange.endLine, 3);
});
