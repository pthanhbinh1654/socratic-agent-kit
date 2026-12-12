# Socratic Agent Kit (`socratic-agent-kit`)
*Personal Master Prompt OS v2.0 — Hệ điều hành tư duy thích nghi & động cơ MCP/CLI không phụ thuộc*

Hệ điều hành phối hợp AI Agent theo mô hình **Giảng viên định hướng — Kỹ sư Agent tự thích nghi**, kết hợp **quy trình tư duy Socratic + kiểm chứng Red-Team** với **động cơ MCP Node.js thuần (0 dependency)** tăng tốc đọc, tìm kiếm, sửa nhiều file và chạy kiểm tra song song.
- **Đa nền tảng thật sự (Windows / macOS / Linux):** Chạy qua Node.js >= 20 (`engine/`) hoặc cài 1 chạm như plugin gốc của **Antigravity (App, IDE, `agy` CLI)**; đồng thời vẫn giữ bộ script PowerShell dự phòng và bản 1-file cho Web Chat.
- **Thích nghi mọi đề tài tương lai:** Tự nghiên cứu bản chất qua **6 Trục Socratic** lưu vào `.ai-memory/04-DOMAIN-RULES.md`, phản biện thiết kế với **Goldfish Subagent ngữ cảnh trắng** trước khi code, và khóa chất lượng qua **5 Cổng nghiệm thu**.

---

## Ba Cách Dùng Chuẩn (Chọn 1 Cách Phù Hợp Nhất)

### Cách 1: Cài làm Plugin gốc của Antigravity (Khuyên dùng — Bật MCP tốc độ cao toàn máy)
Cài 1 lần trên Windows / macOS / Linux (yêu cầu Node.js >= 20):

```bash
agy plugin install https://github.com/pthanhbinh1654/socratic-agent-kit
```

Plugin tự nạp 6 MCP tool (`batch_search`, `apply_edits`, `quick_outline`, `read_slices`, `run_checks`, `socratic_ops` kèm tra cứu `recall`), 2 hook (`SessionStart` < 50ms & `PreInvocation` chống quên), 4 skill `master-*` và bộ luật định tuyến [`rules/AGENTS.md`](./rules/AGENTS.md).

### Cách 2: Đặt vào từng dự án dưới dạng thư mục ẩn `.master`
Đứng tại thư mục gốc của bất kỳ dự án nào, clone vào `.master`:

```bash
git clone https://github.com/pthanhbinh1654/socratic-agent-kit.git .master
```

Sau đó mở công cụ AI bất kỳ (Antigravity, Claude Code, Cursor, Codex, Windsurf) và nói 1 dòng:

> **`Đọc .master/MASTER.md và triển khai cho mình: [nêu ý tưởng / hoặc: khảo sát dự án này]`**

AI sẽ tự gọi `socratic_ops(bootstrap)` / `node .master/engine/cli.mjs bootstrap` để dựng `.ai-memory/` (5 ngăn `< 1.200 tokens`), bật `.antigravityignore`, gắn hook `SessionStart` đa nền tảng và **giấu sạch `.master/`, `.ai-memory/` trong `.git/info/exclude`**.

### Cách 3: Dùng trên Trình duyệt Web (ChatGPT / Claude / Gemini Web)
Kéo-thả hoặc dán duy nhất file [`dist/PORTABLE-WEB-MASTER.md`](./dist/PORTABLE-WEB-MASTER.md) vào đầu phiên chat.

---

## Kiến Trúc & Tính Năng Động Cơ v2.0

```text
.
├── plugin.json, mcp_config.json, hooks.json, rules/AGENTS.md   # Đóng gói Antigravity Plugin chuẩn
├── MASTER.md                              # Điểm vào duy nhất cho AI (Hiến pháp & Bước 0)
├── engine/                                # Động cơ Node.js >= 20 ESM (0 dependency, đa nền tảng)
│   ├── mcp-server.mjs                     # MCP Stdio Server (6 tools) + chế độ --cli cho subagent
│   ├── cli.mjs                            # CLI 8 lệnh: bootstrap|shield|skeleton|digest|recall|audit|cleanroom|pre-push
│   ├── session-start.mjs                  # Hook SessionStart (<50ms): Cold Snapshot & Warm Memory
│   ├── pre-invocation.mjs                 # Hook PreInvocation: Tái neo trí nhớ định kỳ / sau compact / trước gate
│   ├── protocol/mcp-stdio.mjs             # JSON-RPC 2.0 Stdio (hỗ trợ cả NDJSON & Content-Length)
│   ├── lib/                               # output.mjs (<=8.8KB + spill), fs-safe.mjs, outliner.mjs (15+ ngôn ngữ)
│   └── tools/                             # batch-search, apply-edits, read-slices, run-checks, recall, toolkit, toolkit-gates
├── core/                                  # PERSONAL-PROFILE.md (<=50L), GLOBAL-LESSONS.md (<=60L), env/ (antigravity, web-ui, win-ps51, smtp-email)
├── skills/                                # 4 gói SKILL.md (Triage + Goldfish, Build, Verify, Retro)
├── scripts/                               # agent-toolkit.ps1 (fallback), session-hook.ps1, sync-adapters.ps1
├── templates/                             # Khung chuẩn 5 ngăn .ai-memory/
├── test/                                  # Bộ test tự động (node --test)
└── dist/PORTABLE-WEB-MASTER.md            # Bản 1-file di động cho Web Chat AI
```

---

## Kiểm Chứng, Kiểm Thử & Tiến Hoá Hệ Thống

```bash
# Chạy toàn bộ bộ test tự động (0 dependency)
npm test

# Kiểm tra chuẩn Antigravity Plugin (chế độ nghiêm ngặt)
agy plugin validate --strict .

# Tự kiểm toán kỷ luật & quét bảo mật trên repo
node engine/cli.mjs audit --project .
```

- **Tiến hoá bài học (`-Evolve`):** Sau khi cập nhật `core/GLOBAL-LESSONS.md` hoặc `core/env/*.md`, chạy `powershell -NoProfile -ExecutionPolicy Bypass -File "./.master/scripts/sync-adapters.ps1" -Evolve` để kiểm tra trần dòng, trùng slug, rò secret và tự biên dịch lại `dist/PORTABLE-WEB-MASTER.md`.
