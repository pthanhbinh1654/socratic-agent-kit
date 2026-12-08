# Socratic Agent Kit (`socratic-agent-kit`)
*Personal Master Prompt OS — Hệ điều hành tư duy & điều phối AI Agent cá nhân*

Hệ điều hành tư duy & điều phối AI Agent cá nhân theo mô hình **Giảng viên định hướng — Kỹ sư Agent tự thích nghi**.
- **Không cần cài Extension IDE bên thứ ba:** Toàn bộ cơ chế tiết kiệm token, lập bản đồ code, bộ nhớ phân tầng, tự nạp ngữ cảnh đầu phiên, quét lỗi tĩnh/bảo mật và chạy phòng sạch đều tích hợp sẵn bên trong, hoạt động đồng nhất trên **Antigravity (App, IDE, `agy` CLI)**, **Claude Code**, **Cursor**, **Codex**, **Windsurf** và **ChatGPT / Claude Web**.
- **Thích nghi mọi đề tài tương lai:** Không học vẹt theo công nghệ cũ. Khi chạm vào bất kỳ lĩnh vực mới lạ nào, AI dùng **6 Trục Gợi Mở Socratic** để tự nghiên cứu bản chất và tự thiết lập bộ quy tắc riêng lưu vào `.ai-memory/04-DOMAIN-RULES.md`.

---

## Cách Dùng Chuẩn (Gọn Tuyệt Đối — Chỉ Cần Gọi 1 File)

### Bước 1: Đặt vào dự án dưới dạng thư mục ẩn `.master`
Đứng tại thư mục gốc của **bất kỳ dự án nào** (thư mục trống mới lên ý tưởng, dự án đang làm dang dở, hoặc repo cũ tải về cần sửa/thu gọn/tối ưu), chạy 1 lệnh:

```bash
git clone https://github.com/pthanhbinh1654/socratic-agent-kit.git .master
```

### Bước 2: Bảo AI đọc đúng 1 file `.master/MASTER.md`
Mở công cụ AI bất kỳ lên và nói tự nhiên trên **1 dòng duy nhất** (không cần chạy lệnh cài đặt tay nào trước):

> **`Đọc .master/MASTER.md và triển khai cho mình: [nêu ý tưởng / hoặc: khảo sát dự án này]`**
> *(Trong IDE hỗ trợ `@`, có thể gõ nhanh: `@.master/MASTER.md ...`)*

**Hậu trường AI tự động phục vụ 100% ngay giây đầu tiên:**
1. **Tự tàng hình khỏi Git của dự án:** Tự động đưa `.master/`, `.ai-memory/`, `.antigravityignore`, `.agents/hooks.json`, `AGENTS.md` vào `.git/info/exclude` -> `git status` của dự án sản phẩm sạch bóng 100%, không bao giờ sợ push nhầm `.master` lên GitHub sản phẩm.
2. **Tự dựng trí nhớ & lá chắn Token:** Tạo bộ nhớ 5 ngăn `.ai-memory/` (trần dòng cứng `< 1.200 tokens`), bật lá chắn `.antigravityignore` và gắn Native Hook tự nạp trí nhớ đầu phiên. Từ phiên làm việc thứ 2 trở đi, bạn mở dự án lên nói chuyện tiếp ngay mà không cần nhắc lại `"Đọc .master/MASTER.md"`.
3. **Tự khám bệnh & đệ trình phương án:**
   - *Dự án mới:* Thẩm định thực tế, soi luồng trọn gói A->Z chống rác, tự sinh `04-DOMAIN-RULES.md` và dừng chờ bạn duyệt.
   - *Dự án đang làm dang dở:* Chạy `skeleton` lập bản đồ 3 màu `XANH - VÀNG - ĐỎ`, không đập đi xây lại vô cớ, ưu tiên nối thông mạch chạy thật sớm nhất.
   - *Dự án cũ cần Sửa lỗi / Thu gọn (Slim-down) / Tối ưu (Optimize):* Chạy `audit`, đo số liệu gốc (Baseline) và trình phương án phẫu thuật.

---

## Hai Cách Nạp Phụ Trợ (Khi Cần)

1. **Dùng trên Trình duyệt Web (ChatGPT / Claude / Gemini Web):**
   Kéo-thả hoặc copy-paste duy nhất 1 file [`dist/PORTABLE-WEB-MASTER.md`](./dist/PORTABLE-WEB-MASTER.md) vào đầu cuộc trò chuyện.
2. **Kích hoạt Global Toàn Máy cho Antigravity (Không cần clone `.master` vào từng repo):**
   Chạy 1 lần trên máy (không cần quyền Admin):
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File "./scripts/sync-adapters.ps1" -EnableGlobalSkills
   ```

---

## Cấu Trúc Kho Lưu Trữ

```text
.
├── MASTER.md                              # Điểm vào duy nhất cho AI (Hiến pháp & Tự thiết lập Bước 0)
├── README.md                              # Hướng dẫn nhanh (File này)
├── .antigravityignore                     # Lá chắn chống nạp file rác làm tốn token
├── core/
│   ├── PERSONAL-PROFILE.md                # Triết lý & tiêu chuẩn vượt thời gian của Chủ nhân (<= 50 dòng)
│   ├── GLOBAL-LESSONS.md                  # Nguyên lý phổ quát mã ngữ nghĩa [UNI:<slug>] (<= 60 dòng)
│   └── env/                               # Gói bẫy nền tảng nạp theo nhu cầu (<= 40 dòng/file: win-ps51, web-ui...)
├── skills/                                # 4 Gói SKILL.md chuẩn quốc tế (Chỉ nạp đúng 1 gói khi cần)
│   ├── master-triage-and-spec/SKILL.md    # Khai phá đề tài, 6 Trục Socratic & Tự sinh 04-DOMAIN-RULES.md
│   ├── master-build-and-evolve/SKILL.md   # Xây mới, Cứu dang dở, Sửa lỗi, Thu gọn, Tối ưu + Cầu dao 3-Strike
│   ├── master-verify-and-ship/SKILL.md    # 5 Cổng thực nghiệm, Phòng sạch & Red-Team Subagent độc lập
│   └── master-retro-and-learn/SKILL.md    # Đóng gói bàn giao, Làm chủ kiến thức, CV & Tiến hoá 2 cấp
├── scripts/
│   ├── agent-toolkit.ps1                  # Động cơ 7-trong-1: bootstrap | shield | skeleton | digest | audit | cleanroom | pre-push
│   ├── session-hook.ps1                   # Hook tự bơm trí nhớ đầu phiên cho Antigravity App/IDE/CLI
│   └── sync-adapters.ps1                  # Tiện ích tùy chọn: liên kết Global & biên dịch lại bản Web
├── templates/
│   └── memory-schemas.md                  # Khung chuẩn 5 ngăn .ai-memory/ trần dòng cứng
└── dist/
    └── PORTABLE-WEB-MASTER.md             # Bản 1-file di động cho các Web Chat AI
```

---

## Nuôi Hệ Thống Tiến Hoá Qua Từng Dự Án

Vì `.master` nằm trong dự án sản phẩm vẫn giữ nguyên kết nối Git riêng của chính nó:
- **Phân tầng 3 cấp chống loãng ngữ cảnh:** Luật riêng dự án nằm ở `.ai-memory/04-DOMAIN-RULES.md`; bẫy theo công nghệ tách vào `core/env/<stack>.md` (chỉ nạp khi dùng stack đó); chỉ nguyên lý phổ quát (đạt **Rule of 2** hoặc lỗi P0) mới lên `core/GLOBAL-LESSONS.md` bằng **mã ngữ nghĩa `[UNI:<slug>]`** để merge song song nhiều dự án không đụng số.
- **Kiểm duyệt & đóng gói 1 lệnh:** Sau khi cập nhật bài học mới, chỉ cần chạy:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File "./.master/scripts/sync-adapters.ps1" -Evolve
  ```
  Lệnh sẽ tự kiểm tra đồng bộ `origin/main`, kiểm trần dòng (nhắc nén ở mốc 50/60 dòng), phát hiện trùng slug, quét chống rò rỉ đường dẫn/secret cá nhân, tự biên dịch lại `dist/PORTABLE-WEB-MASTER.md` và in `git diff` gọn để bạn duyệt rồi `git commit && git push`!
