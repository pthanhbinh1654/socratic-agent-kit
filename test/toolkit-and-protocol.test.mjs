import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildPreInvocationPayload } from "../engine/pre-invocation.mjs";
import { buildSessionStartPayload } from "../engine/session-start.mjs";
import { handleSocraticOps } from "../engine/tools/toolkit.mjs";

const MASTER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeGitProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sak-ops-"));
  execFileSync("git", ["-C", dir, "init", "-q"]);
  execFileSync("git", ["-C", dir, "config", "user.email", "tester@example.com"]);
  execFileSync("git", ["-C", dir, "config", "user.name", "Tester"]);
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "demo-app", scripts: { test: "node --version" } }, null, 2));
  fs.writeFileSync(path.join(dir, "README.md"), "# Demo App\n\nSee [src/index.js](src/index.js).\n");
  fs.writeFileSync(path.join(dir, "src", "index.js"), "export function main() {\n  return 42;\n}\n");
  execFileSync("git", ["-C", dir, "add", "package.json", "README.md", "src/index.js"]);
  execFileSync("git", ["-C", dir, "commit", "-qm", "init"]);
  return dir;
}

test("socratic_ops bootstrap, shield, skeleton, digest, audit, cleanroom, and pre-push", async () => {
  const dir = makeGitProject();
  try {
    // Cold-start session snapshot before bootstrap
    const coldRaw = buildSessionStartPayload(JSON.stringify({ cwd: dir }));
    const coldObj = JSON.parse(coldRaw);
    const coldMsg = coldObj.injectSteps[0].systemMessage.systemMessage;
    assert.ok(coldMsg.includes("Cold-Start Workspace Snapshot"));
    assert.ok(Buffer.byteLength(coldMsg, "utf8") < 1500);

    // Bootstrap
    const boot = await handleSocraticOps({ action: "bootstrap", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(boot.ok, true);
    assert.ok(fs.existsSync(path.join(dir, ".ai-memory", "00-STATE.md")));
    assert.ok(fs.existsSync(path.join(dir, ".antigravityignore")));
    assert.ok(fs.existsSync(path.join(dir, "AGENTS.md")));
    const hooksCfg = JSON.parse(fs.readFileSync(path.join(dir, ".agents", "hooks.json"), "utf8"));
    assert.ok(hooksCfg["master-session-memory"].SessionStart[0].command.startsWith("node -e"));
    const excludeTxt = fs.readFileSync(path.join(dir, ".git", "info", "exclude"), "utf8");
    assert.ok(excludeTxt.includes(".ai-memory/"));

    // Warm session snapshot after bootstrap
    const warmRaw = buildSessionStartPayload(JSON.stringify({ cwd: dir }));
    const warmMsg = JSON.parse(warmRaw).injectSteps[0].systemMessage.systemMessage;
    assert.ok(warmMsg.includes("Auto Session Memory"));
    assert.ok(warmMsg.includes("00-STATE.md"));

    // Shield, Skeleton, Digest
    const shield = await handleSocraticOps({ action: "shield", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(shield.ok, true);
    const skel = await handleSocraticOps({ action: "skeleton", projectDir: dir }, dir, MASTER_ROOT);
    assert.ok(skel.text.includes("L1:function:main"));
    const dig = await handleSocraticOps({ action: "digest", projectDir: dir }, dir, MASTER_ROOT);
    assert.ok(dig.text.includes("commit: "));

    // Clean audit & pre-push on healthy project
    const auditOk = await handleSocraticOps({ action: "audit", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(auditOk.ok, true);
    assert.equal(auditOk.failCount, 0);

    const ppOk = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(ppOk.ok, true);
    assert.equal(ppOk.failCount, 0);

    // Cleanroom head-tail verification on failing command + teardown
    const crFail = await handleSocraticOps({
      action: "cleanroom",
      projectDir: dir,
      testCommand: "node -e \"console.log('CR_HEAD'); for(let i=0;i<180;i++) console.log('line '+i); console.error('CR_TAIL_ERR'); process.exit(3)\"",
    }, dir, MASTER_ROOT);
    assert.equal(crFail.ok, false);
    assert.ok(crFail.text.includes("CR_HEAD"));
    assert.ok(crFail.text.includes("CR_TAIL_ERR"));
    assert.ok(crFail.text.includes("Cleanroom torn down cleanly"));

    // Audit catches multi-line empty catch, memory cap overflow, and dynamic dummy secret
    fs.writeFileSync(path.join(dir, "src", "bad.js"), "try {\n  run();\n} catch (err) {\n  // swallowed\n}\nconst k = \"" + "AK" + "IAIOSFODNN7EXAMPLE\";\n");
    fs.writeFileSync(path.join(dir, ".ai-memory", "00-STATE.md"), Array(55).fill("line").join("\n"));
    const auditFail = await handleSocraticOps({ action: "audit", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(auditFail.ok, false);
    assert.ok(auditFail.text.includes("exceeds cap"));
    assert.ok(auditFail.text.includes("Potential secret [AWS-Access-Key]"));
    assert.ok(auditFail.text.includes("Swallowed/empty exception handler in src/bad.js:3"));

    // Pre-push catches broken relative link in README
    fs.writeFileSync(path.join(dir, "README.md"), "# Demo\n[broken](missing/doc.md)\n");
    const ppBroken = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(ppBroken.ok, false);
    assert.ok(ppBroken.text.includes("Broken relative doc/image link"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("MCP stdio server handles NDJSON and Content-Length framing across all 6 tools", async () => {
  const dir = makeGitProject();
  const child = spawn(process.execPath, [path.join(MASTER_ROOT, "engine", "mcp-server.mjs")], {
    cwd: dir,
    stdio: ["pipe", "pipe", "pipe"],
  });

  const frames = [];
  let buf = Buffer.alloc(0);
  child.stdout.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length > 0) {
      const peek = buf.subarray(0, Math.min(buf.length, 32)).toString("latin1").toLowerCase();
      if (peek.startsWith("content-length:")) {
        const scan = buf.toString("latin1");
        const sep = /\r?\n\r?\n/.exec(scan);
        if (!sep) break;
        const m = /^content-length:\s*(\d+)/im.exec(scan.slice(0, sep.index));
        const len = Number(m[1]);
        const bodyStart = sep.index + sep[0].length;
        if (buf.length < bodyStart + len) break;
        frames.push({ framing: "cl", msg: JSON.parse(buf.subarray(bodyStart, bodyStart + len).toString("utf8")) });
        buf = buf.subarray(bodyStart + len);
      } else {
        const nl = buf.indexOf(0x0a);
        if (nl === -1) break;
        const line = buf.subarray(0, nl).toString("utf8").trim();
        buf = buf.subarray(nl + 1);
        if (line) frames.push({ framing: "ndjson", msg: JSON.parse(line) });
      }
    }
  });

  const waitForId = (id) => new Promise((resolve, reject) => {
    const deadline = Date.now() + 5000;
    const poll = () => {
      const hit = frames.find((f) => f.msg.id === id);
      if (hit) return resolve(hit);
      if (Date.now() > deadline) return reject(new Error(`Timeout waiting for JSON-RPC id=${id}`));
      setTimeout(poll, 20);
    };
    poll();
  });

  try {
    // 1. NDJSON with stray leading blank lines + initialize + initialized + tools/list
    child.stdin.write("\r\n\n" + JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }) + "\n");
    const initRes = await waitForId(1);
    assert.equal(initRes.framing, "ndjson");
    assert.equal(initRes.msg.result.serverInfo.name, "socratic-agent-kit");

    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");
    const listRes = await waitForId(2);
    const toolNames = listRes.msg.result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, ["batch_search", "apply_edits", "quick_outline", "read_slices", "run_checks", "socratic_ops"]);

    // 2. Content-Length tools/call (quick_outline + socratic_ops)
    const callPayload = JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "quick_outline", arguments: { cwd: dir, paths: ["src/index.js"], mode: "outline" } },
    });
    child.stdin.write(`Content-Length: ${Buffer.byteLength(callPayload, "utf8")}\r\n\r\n${callPayload}`);
    const outlineRes = await waitForId(3);
    assert.equal(outlineRes.framing, "cl");
    assert.ok(outlineRes.msg.result.content[0].text.includes("main"));

    const opsPayload = JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "socratic_ops", arguments: { action: "skeleton", projectDir: dir } },
    });
    child.stdin.write(opsPayload + "\n");
    const opsRes = await waitForId(4);
    assert.equal(opsRes.framing, "ndjson");
    assert.ok(opsRes.msg.result.content[0].text.includes("L1:function:main"));

    child.stdin.end();
    await new Promise((r) => child.on("close", r));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("socratic_ops recall returns coordinate index and ranked query matches", async () => {
  const dir = makeGitProject();
  try {
    await handleSocraticOps({ action: "bootstrap", projectDir: dir }, dir, MASTER_ROOT);
    fs.appendFileSync(path.join(dir, ".ai-memory", "04-DOMAIN-RULES.md"), "\n6. Always enforce custom token-bucket rate limit 60rpm.\n", "utf8");

    const idxRes = await handleSocraticOps({ action: "recall", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(idxRes.ok, true);
    assert.ok(idxRes.text.includes("SOCRATIC MEMORY COORDINATE INDEX"));
    assert.ok(idxRes.text.includes("antigravity.md"));
    assert.ok(idxRes.text.includes("skeleton-first"));

    const qRes = await handleSocraticOps({ action: "recall", projectDir: dir, query: "token-bucket 60rpm" }, dir, MASTER_ROOT);
    assert.equal(qRes.ok, true);
    assert.ok(qRes.text.includes(".ai-memory/04-DOMAIN-RULES.md"));
    assert.ok(qRes.text.includes("60rpm"));

    const agyRes = await handleSocraticOps({ action: "recall", projectDir: dir, query: "grill-me" }, dir, MASTER_ROOT);
    assert.ok(agyRes.text.includes("antigravity.md"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("PreInvocation hook stays silent on normal turns and re-anchors on periodic, compact, and phase_gate", () => {
  const dir = makeGitProject();
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "sak-preinv-"));
  try {
    fs.mkdirSync(path.join(dir, ".ai-memory"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".ai-memory", "00-STATE.md"), "- [ ] **ĐANG LÀM -> Slice 2:** Auth flow\n", "utf8");
    fs.writeFileSync(path.join(dir, ".ai-memory", "04-DOMAIN-RULES.md"), "1. Rule A\n", "utf8");

    const mk = (extra) => buildPreInvocationPayload(JSON.stringify({ cwd: dir, conversationId: "conv-test-1", ...extra }), { stateDir });

    assert.equal(mk({ invocationNum: 1, initialNumSteps: 2 }), "{}");
    assert.equal(mk({ invocationNum: 3, initialNumSteps: 6, lastUserInput: "continue slice 2" }), "{}");

    const periodic = JSON.parse(mk({ invocationNum: 12, initialNumSteps: 25, lastUserInput: "keep coding" }));
    assert.ok(periodic.injectSteps[0].systemMessage.systemMessage.includes("periodic"));
    assert.ok(periodic.injectSteps[0].systemMessage.systemMessage.includes("Slice 2"));

    const compacted = JSON.parse(mk({ invocationNum: 13, initialNumSteps: 4, lastUserInput: "after compact" }));
    assert.ok(compacted.injectSteps[0].systemMessage.systemMessage.includes("compacted"));

    const gate = JSON.parse(mk({ invocationNum: 14, initialNumSteps: 6, lastUserInput: "hoàn thành rồi, chuẩn bị push" }));
    assert.ok(gate.injectSteps[0].systemMessage.systemMessage.includes("phase_gate"));
    assert.ok(gate.injectSteps[0].systemMessage.systemMessage.includes("pre-push"));

    // Repeating same prompt on next invocation should not spam duplicate gate reminder
    assert.equal(mk({ invocationNum: 15, initialNumSteps: 8, lastUserInput: "hoàn thành rồi, chuẩn bị push" }), "{}");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test("pre-push catches deleted sensitive file in git history and warns on copyleft dependency", async () => {
  const dir = makeGitProject();
  try {
    // Copyleft dependency warning under Apache License
    fs.writeFileSync(path.join(dir, "LICENSE"), "Apache License\nVersion 2.0\n", "utf8");
    fs.writeFileSync(path.join(dir, "requirements.txt"), "PyMuPDF==1.24.0\n", "utf8");
    execFileSync("git", ["-C", dir, "add", "LICENSE", "requirements.txt"]);
    execFileSync("git", ["-C", dir, "commit", "-qm", "add license and reqs"]);

    const warnRes = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(warnRes.ok, true);
    assert.ok(warnRes.warnCount >= 1);
    assert.ok(warnRes.text.includes("strong-copyleft"));

    // Deleted sensitive file in git history must still fail
    const pemFile = path.join(dir, "leaked.pem");
    fs.writeFileSync(pemFile, "dummy cert content\n", "utf8");
    execFileSync("git", ["-C", dir, "add", "leaked.pem"]);
    execFileSync("git", ["-C", dir, "commit", "-qm", "oops pem"]);
    fs.rmSync(pemFile);
    execFileSync("git", ["-C", dir, "rm", "-q", "leaked.pem"]);
    execFileSync("git", ["-C", dir, "commit", "-qm", "delete pem"]);

    const failRes = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(failRes.ok, false);
    assert.ok(failRes.text.includes("Sensitive file(s) found in Git history"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("recall supports diacritic-insensitive Vietnamese queries", async () => {
  const dir = makeGitProject();
  try {
    const res = await handleSocraticOps({ action: "recall", projectDir: dir, query: "kiem thu" }, dir, MASTER_ROOT);
    assert.equal(res.ok, true);
    assert.ok(res.text.includes("SOCRATIC RECALL ('kiem thu'"));
    assert.ok(res.text.includes("GLOBAL-LESSONS.md") || res.text.includes("SKILL.md"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("pre-push blocks newly-staged .env/.key, nested broken docs links, and expanded secret rules", async () => {
  const dir = makeGitProject();
  try {
    // .env.example is allowed, while newly-staged .env & .key must fail BEFORE commit
    fs.writeFileSync(path.join(dir, ".env.example"), "PORT=3000\n", "utf8");
    execFileSync("git", ["-C", dir, "add", ".env.example"]);
    const okExample = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(okExample.ok, true, `.env.example must be allowed:\n${okExample.text}`);

    fs.writeFileSync(path.join(dir, ".env"), "PORT=3000\n", "utf8");
    fs.writeFileSync(path.join(dir, "server.key"), "not-a-header\n", "utf8");
    fs.mkdirSync(path.join(dir, "docs", "guides"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, "docs", "guides", "setup.md"),
      "# Setup\n```md\n[fenced](ignore-me.md)\n```\n[broken](missing-nested.md)\n",
      "utf8",
    );
    const fakeStripe = "sk_" + "live_" + "1234567890abcdefghij1234";
    const fakeDbUri = "post" + "gres://admin:Sup3rS3cretPw@db.internal:5432/app";
    const safeDbUri = "post" + "gres://admin:password@localhost:5432/app";
    fs.writeFileSync(path.join(dir, "src", "cfg.js"), `export const a = "${fakeStripe}";\nexport const b = "${fakeDbUri}";\nexport const c = "${safeDbUri}";\n`, "utf8");
    execFileSync("git", ["-C", dir, "add", ".env", "server.key", "docs/guides/setup.md", "src/cfg.js"]);

    const failRes = await handleSocraticOps({ action: "pre-push", projectDir: dir }, dir, MASTER_ROOT);
    assert.equal(failRes.ok, false);
    assert.ok(failRes.text.includes(".env"), "Newly staged .env must be blocked before commit");
    assert.ok(failRes.text.includes("server.key"), "Newly staged .key must be blocked before commit");
    assert.ok(failRes.text.includes("missing-nested.md"), "Nested docs/**/*.md broken link must be caught");
    assert.ok(!failRes.text.includes("ignore-me.md"), "Links inside fenced code blocks must be ignored");
    assert.ok(failRes.text.includes("Stripe-Live-Key"));
    assert.ok(failRes.text.includes("Credentialed-DB-URI"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("cleanroom enforces timeoutSec and tears down sandbox cleanly", async () => {
  const dir = makeGitProject();
  try {
    const res = await handleSocraticOps({
      action: "cleanroom",
      projectDir: dir,
      timeoutSec: 5,
      testCommand: "node -e \"setTimeout(() => {}, 20000)\"",
    }, dir, MASTER_ROOT);
    assert.equal(res.ok, false);
    assert.equal(res.exitCode, 124);
    assert.ok(res.text.includes("timed out after 5s"));
    assert.ok(res.text.includes("Cleanroom torn down cleanly"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("socratic_ops evolve enforces budgets, duplicate slugs, and Portable Web bundle sync", async () => {
  const tmpMaster = fs.mkdtempSync(path.join(os.tmpdir(), "sak-evolve-"));
  try {
    fs.mkdirSync(path.join(tmpMaster, "core", "env"), { recursive: true });
    fs.writeFileSync(path.join(tmpMaster, "MASTER.md"), "# Master\n", "utf8");
    fs.writeFileSync(path.join(tmpMaster, "core", "PERSONAL-PROFILE.md"), "# Profile\n- Concise\n", "utf8");
    fs.writeFileSync(path.join(tmpMaster, "core", "GLOBAL-LESSONS.md"), "# Lessons\n- **[UNI:alpha]** Rule 1\n", "utf8");
    fs.writeFileSync(path.join(tmpMaster, "core", "env", "win.md"), "# Win\n- **[ENV:win-a]** Rule A\n", "utf8");

    // 1. Check fails before bundle is built
    const stale1 = await handleSocraticOps({ action: "evolve", projectDir: tmpMaster, checkOnly: true }, tmpMaster, tmpMaster);
    assert.equal(stale1.ok, false);
    assert.ok(stale1.text.includes("missing"));

    // 2. Build compiles dist/PORTABLE-WEB-MASTER.md and check passes
    const built = await handleSocraticOps({ action: "evolve", projectDir: tmpMaster }, tmpMaster, tmpMaster);
    assert.equal(built.ok, true);
    assert.ok(fs.existsSync(path.join(tmpMaster, "dist", "PORTABLE-WEB-MASTER.md")));

    const fresh = await handleSocraticOps({ action: "evolve", projectDir: tmpMaster, checkOnly: true }, tmpMaster, tmpMaster);
    assert.equal(fresh.ok, true);

    // 3. Adding a duplicate [UNI:*] slug fails evolve
    fs.appendFileSync(path.join(tmpMaster, "core", "GLOBAL-LESSONS.md"), "- **[UNI:alpha]** Dup\n", "utf8");
    const dupRes = await handleSocraticOps({ action: "evolve", projectDir: tmpMaster, checkOnly: true }, tmpMaster, tmpMaster);
    assert.equal(dupRes.ok, false);
    assert.ok(dupRes.text.includes("Duplicate [UNI:*] slug(s)"));
  } finally {
    fs.rmSync(tmpMaster, { recursive: true, force: true });
  }
});
