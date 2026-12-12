# Socratic Agent Kit (`socratic-agent-kit`)
*Personal Master Prompt OS v2.1 — Hệ điều hành tư duy thích nghi & động cơ MCP/CLI không phụ thuộc ([CHANGELOG](./CHANGELOG.md))*

Hệ điều hành phối hợp AI Agent theo mô hình **Giảng viên định hướng — Kỹ sư Agent tự thích nghi**, kết hợp **Spec-Driven Development + kiểm chứng Red-Team** với **động cơ MCP Node.js thuần (0 dependency)** tăng tốc đọc, tìm kiếm, sửa nhiều file và chạy kiểm tra song song.
- **Đa nền tảng thật sự (Windows / macOS / Linux):** Chạy qua Node.js >= 20 (`engine/`) hoặc cài 1 chạm như plugin gốc của **Antigravity (App, IDE, `agy` CLI)**; giữ sẵn PowerShell fallback (`scripts/`) và bản 1-file cho Web Chat.
- **Thích nghi & Chống quên ở phiên dài:** Tự sinh luật riêng qua **6 Trục Socratic** vào `.ai-memory/04-DOMAIN-RULES.md`, phản biện **Goldfish** trước khi code, tự tái neo trí nhớ qua hook `PreInvocation` và tra cứu ngược tức thì bằng `socratic_ops(recall)`.

---

## Ba Cách Cài Đặt & Khởi Chạy

### Cách 1: Cài làm Plugin gốc của Antigravity (Khuyên dùng — Bật MCP tốc độ cao toàn máy)
Mở **PowerShell / Terminal ngoài máy tính** *(không dán URL trực tiếp vào `/plugin install` trong khung chat)* và clone thẳng vào thư mục plugin toàn cục (yêu cầu Node.js >= 20):

- **Windows (PowerShell):**
  ```powershell
  git clone https://github.com/pthanhbinh1654/socratic-agent-kit.git "$env:USERPROFILE\.gemini\config\plugins\socratic-agent-kit"
  ```
- **macOS / Linux:**
  ```bash
  git clone https://github.com/pthanhbinh1654/socratic-agent-kit.git "$HOME/.gemini/config/plugins/socratic-agent-kit"
  ```
- *(Hoặc cài từ thư mục cục bộ/CLI: `agy plugin install <đường-dẫn-thư-mục>` | Cập nhật sau này: `git -C ~/.gemini/config/plugins/socratic-agent-kit pull`.)*

Tự nạp 6 MCP tool (`batch_search`, `apply_edits`, `quick_outline`, `read_slices`, `run_checks`, `socratic_ops`), 2 hook (`SessionStart` < 50ms & `PreInvocation` chống quên), 4 skill `master-*` và bộ luật [`rules/AGENTS.md`](./rules/AGENTS.md).

### Cách 2: Đặt vào từng dự án dưới dạng thư mục ẩn `.master`
```bash
git clone https://github.com/pthanhbinh1654/socratic-agent-kit.git .master
```
Mở công cụ AI bất kỳ (Antigravity, Claude Code, Cursor, Codex, Windsurf) và nói 1 dòng:
> **`Đọc .master/MASTER.md và triển khai cho mình: [nêu ý tưởng / hoặc: khảo sát dự án này]`**

AI tự chạy `socratic_ops(bootstrap)` / `node .master/engine/cli.mjs bootstrap` để dựng 5 ngăn `.ai-memory/` (`< 1.200 tokens`), bật `.antigravityignore`, gắn 2 hook `SessionStart` + `PreInvocation` và **giấu sạch `.master/`, `.ai-memory/` trong `.git/info/exclude`**.

### Cách 3: Dùng trên Trình duyệt Web (ChatGPT / Claude / Gemini Web)
Kéo-thả hoặc dán duy nhất file [`dist/PORTABLE-WEB-MASTER.md`](./dist/PORTABLE-WEB-MASTER.md) vào đầu phiên chat.

---

## Hướng Dẫn Sử Dụng Hàng Ngày

### 1. Luồng Spec-Driven 4 Pha (`MASTER.md`)
1. **Triage & Spec (`Skill 01`):** Khảo sát bằng `skeleton` / `quick_outline` → đào sâu **6 Trục Socratic** → sinh `.ai-memory/04-DOMAIN-RULES.md` + `02-CONTRACT.md` → **Goldfish Subagent ngữ cảnh trắng** phản biện trước khi code → dừng chờ bạn duyệt.
2. **Thi công từng Slice (`Skill 02`):** Làm dứt điểm từng lát cắt dọc bằng `batch_search`, `read_slices`, `apply_edits` (kèm `verify`), `run_checks`; đụng cùng 1 lỗi quá 3 lần thì kích hoạt **Cầu dao 3-Strike**.
3. **Nghiệm thu 5 Cổng (`Skill 03`):** Chạy `audit`, `cleanroom` (phòng sạch đường dẫn Unicode), Real E2E, Phép thử phản chứng, đối chiếu Spec-Drift và **Red-Team độc lập**.
4. **Bàn giao & Tiến hóa (`Skill 04`):** Chạy cổng `pre-push` (`0 FAIL`, quét cả lịch sử `git log --all` & license copyleft) rồi chắt lọc bài học về `core/GLOBAL-LESSONS.md`.

### 2. Chống Quên & Tra Cứu Ngược Trí Nhớ (`PreInvocation` + `recall`)
- **Tự tái neo (`PreInvocation` hook):** Im lặng ở các lượt bình thường (`0` token thừa), chỉ tự bơm nhắc ngắn (`<= 750B`) khi: chạm mốc định kỳ **mỗi 12 lượt** (`periodic`), ngay **sau `/compact`** (`compacted`), khi **`.ai-memory/` vừa cập nhật** (`memory_updated`), hoặc khi prompt chạm từ khóa **push/verify/bàn giao** (`phase_gate`).
- **Tra cứu ngược tức thì (`recall`):** Khi không chắc quy tắc nào trong `.master` hoặc `.ai-memory/`, gọi `socratic_ops(action: "recall", query: "...")` hoặc chạy CLI:
  ```bash
  node .master/engine/cli.mjs recall --project .                  # Xem Bảng Tọa Độ Trí Nhớ
  node .master/engine/cli.mjs recall --project . -q "pre-push"      # Tra chính xác đoạn luật khớp
  ```

### 3. Tận Dụng Actions Khi Dùng Google Antigravity ([`core/env/antigravity.md`](./core/env/antigravity.md))
*(Chỉ kích hoạt khi chạy trên Antigravity App / `agy` CLI / IDE — không tốn token trên nền tảng khác)*
- **AI chủ động gọi trực tiếp:** `research` subagent (Goldfish & Red-Team), `browser` subagent (Multi-Pass UI QA), `run_workflow` (quét song song nhiều file), `schedule`, `ask_question`, `generative_ui`.
- **Slash Actions phía người dùng (AI nhắc đúng thời điểm):** `/plan /grill-me` (chốt Spec kèm `Orchestrator`), `/goal` (chạy dài tới khi verify xong), `/boost` (gỡ bug khó/3-Strike), `/swarm` (chia module tách file), `/btw` (hỏi phụ khi agent đang chạy), `/compact` (khi vượt `150k–250k` token), `/automation` (lịch quét định kỳ).

### 4. Bộ 6 MCP Tool & Chế Độ `--cli` Cho Subagent
- **`batch_search`** (`text`/`regex`/`symbol`/`glob`/`fuzzy`/read-only `git`, tối đa 20 truy vấn/lượt) · **`quick_outline`** / **`read_slices`** (trích symbol 15+ ngôn ngữ gồm TS arrow & SQL CTE, định vị `Class.method`) · **`apply_edits`** (sửa nguyên tử tối đa 50 file, tự hoàn tác khi lỗi I/O, giữ CRLF, vá lệch dòng `±50`, kèm `verify`) · **`run_checks`** (chạy song song 12 lệnh, gập log Head-Tail `<= 8.8 KB`) · **`socratic_ops`** (`bootstrap|shield|skeleton|digest|recall|audit|cleanroom|pre-push|evolve`).
- Subagent hoặc swarm worker chưa gắn MCP dùng trực tiếp qua CLI: `node .master/engine/mcp-server.mjs --cli --help`.

---

## Cấu Trúc Kho Lưu Trữ & Lệnh Kiểm Chứng

```text
.
├── plugin.json, mcp_config.json, hooks.json, rules/AGENTS.md   # Đóng gói Antigravity Plugin chuẩn
├── MASTER.md                              # Điểm vào duy nhất cho AI (Hiến pháp & Bước 0)
├── engine/                                # Động cơ Node.js >= 20 ESM (0 dependency, đa nền tảng)
│   ├── mcp-server.mjs                     # MCP Stdio Server (6 tools) + chế độ --cli cho subagent
│   ├── cli.mjs                            # CLI 9 lệnh: bootstrap|shield|skeleton|digest|recall|audit|cleanroom|pre-push|evolve
│   ├── session-start.mjs                  # Hook SessionStart (<50ms): Cold Snapshot & Warm Memory
│   ├── pre-invocation.mjs                 # Hook PreInvocation: Tái neo trí nhớ định kỳ / sau compact / trước gate
│   ├── protocol/mcp-stdio.mjs             # JSON-RPC 2.0 Stdio (NDJSON & Content-Length)
│   ├── lib/                               # output.mjs (<=8.8KB + spill), fs-safe.mjs, outliner.mjs, security-rules.mjs
│   └── tools/                             # batch-search, apply-edits, read-slices, run-checks, recall, toolkit, toolkit-gates, evolve
├── core/                                  # PERSONAL-PROFILE.md (<=50L), GLOBAL-LESSONS.md (<=60L), env/ (antigravity, web-ui, win-ps51, smtp-email)
├── skills/                                # 4 gói SKILL.md (Triage + Goldfish, Build, Verify, Retro)
├── scripts/                               # agent-toolkit.ps1 (fallback), session-hook.ps1, sync-adapters.ps1
├── templates/                             # Khung chuẩn 5 ngăn .ai-memory/
├── test/                                  # Bộ test tự động (node --test)
└── dist/PORTABLE-WEB-MASTER.md            # Bản 1-file di động cho Web Chat AI
```

```bash
npm test                                   # Chạy bộ test tự động (0 dependency)
agy plugin validate --strict .             # Kiểm tra chuẩn Antigravity Plugin
npm run audit                              # Quét kỷ luật, secret & code-smell
npm run evolve:check                       # Kiểm trần dòng, trùng slug & đồng bộ Portable Web bundle
node engine/cli.mjs cleanroom --project . --test-command "npm test"
npm run prepush                            # Cổng vệ sinh + lịch sử git + copyleft trước khi push
```

- **Tiến hóa bài học đa nền tảng (`evolve`):** Chạy `npm run evolve` (`node engine/cli.mjs evolve --project .`, hoạt động trên Windows/macOS/Linux; hoặc fallback `scripts/sync-adapters.ps1 -Evolve`) để kiểm trần dòng, trùng slug `[UNI:*]`/`[ENV:*]`, rò secret và biên dịch lại [`dist/PORTABLE-WEB-MASTER.md`](./dist/PORTABLE-WEB-MASTER.md).
