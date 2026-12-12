---
name: master-retro-and-learn
description: >-
  Finalizes release documentation honestly, hands over deep architectural
  understanding to the project owner, crafts evidence-based CV/interview
  material, and graduates universal discoveries into GLOBAL-LESSONS.md.
  Activate after verification passes or when wrapping up a project/study.
---

# SKILL 04: Đóng Gói Bàn Giao, Làm Chủ Tri Thức & Tiến Hoá Hệ Thống

> **Định vị `<MASTER_ROOT>`:** Là thư mục gốc chứa bộ Master OS (thư mục cha 2 cấp `../../` của file `SKILL.md` này, thường tại `<WORKDIR>/.master`; hoặc theo `../.master-root` khi liên kết Global).

**Nguyên tắc:** Dựa 100% trên sản phẩm thực tế, lịch sử thay đổi (`git log`/`diff`) và số đo đã xác thực trong `.ai-memory/03-VERIFY.md` — tuyệt đối không tô hồng hay bịa đặt con số.

---

## 1. Hoàn Thiện Tài Liệu Phân Tầng, Trực Quan & Đóng Bản Sạch (Pre-Push & Release)

1. **Kiến trúc Tài liệu Phân Tầng (Modular Docs — Cấm dồn tất cả vào 1 file README dài ngoằng):**
   - **`README.md` (Trang chủ gọn ~60–90 dòng — Hub điều hướng):** Định vị 10 giây ngay đầu trang + **GIF/ảnh demo thật** quay từ bản mới nhất + so sánh trung thực (*khi nào nên dùng / khi nào chọn công cụ khác*) + **bảng liên kết 1-click** sang các tài liệu chuyên biệt trong `docs/`:
     - `docs/SETUP.md`: Hướng dẫn tải về, cài đặt từng HĐH/Docker, cấu hình `.env` & biến môi trường.
     - `docs/USER_GUIDE.md`: Hướng dẫn sử dụng từng tính năng kèm **ảnh chụp màn hình / GIF trực quan** (`docs/screenshots/`) giúp người mới nhìn là hiểu ngay.
     - `docs/ARCHITECTURE.md`: Stack công nghệ, sơ đồ kiến trúc (Mermaid), luồng dữ liệu & quyết định kỹ thuật.
     - `docs/SECURITY.md` *(hoặc `docs/CRYPTO_SPEC.md`)*: Mô hình bảo mật, giới hạn đã biết & xử lý sự cố phổ biến.
2. **Kiểm tra vệ sinh tuyệt đối & Đóng bản SemVer trước khi push:**
   - **BẮT BUỘC chạy cổng 1 lệnh:** `socratic_ops(action: "pre-push", projectDir: "<REPO_DIR>")` hoặc `node "<MASTER_ROOT>/engine/cli.mjs" pre-push --project "<REPO_DIR>"` *(fallback: `powershell -NoProfile -ExecutionPolicy Bypass -File "<MASTER_ROOT>/scripts/agent-toolkit.ps1" -Action pre-push -ProjectDir "<REPO_DIR>"`)* và chỉ được `git push` khi đạt **`0 FAIL`** (tự chặn `.env`, `.db`, `.venv`, `.master/`, `.ai-memory/`, secret/đường dẫn cá nhân, link/ảnh gãy trong `README`/`docs`, và kiểm tra sớm quyền `workflow` của GitHub CLI).
   - Khi nâng cấp lớn từ phiên bản cũ trên GitHub: giữ rõ mốc bản cũ (`v1.0` / tag `v1.0.0`), đóng bản mới theo SemVer (`main` + `v2.0` / tag `v2.0.0` + `CHANGELOG.md`), bổ sung bản dịch `-vi.md` đồng bộ nếu dự án song ngữ, và đảm bảo CI chạy xanh.
3. **Bản quyền số & Xác thực tác giả (`[UNI:digital-copyright-verified]`):**
   - Trước khi bật Public hoặc cắt tag phát hành: đảm bảo có đủ `LICENSE` (Apache-2.0 hoặc AGPL-3.0 nếu cần khóa thương mại mở nguồn), `NOTICE` ghi rõ tác giả & năm bản quyền theo Điều 4d, đồng bộ trường `license` trong manifest (`package.json`/`pyproject.toml`), và dùng SSH/GPG commit & signed tag (`git commit -S`, `git tag -s`) để GitHub hiện huy hiệu **`Verified`** mà không sửa lại lịch sử commit cũ.
   - Đồng thời kiểm tương thích license thư viện bên thứ 3 (không trộn phụ thuộc AGPL/GPL vào repo Apache-2.0/MIT) và quét toàn bộ lịch sử `git log --all` bảo đảm 0 `.env`/khóa bí mật từng lọt vào các commit trước đó (được `pre-push` kiểm tra tự động).

---

## 2. Bàn Giao Quyền Làm Chủ Đề Tài Cho Chủ Dự Án

Giúp Chủ dự án nắm trọn ruột gan sản phẩm chứ không phụ thuộc mù quáng vào AI:
- **3–5 Quyết định Kiến trúc & Đánh đổi (Trade-offs) cốt lõi nhất:** Nằm ở thành phần nào, vì sao chọn phương án đó cho đặc thù đề tài này, và điều gì sẽ vỡ nếu thay đổi tuỳ tiện.
- **Vùng Tri thức Nên Tự Đào Sâu:** Chỉ ra thẳng thắn những điểm mù kỹ thuật từng xuất hiện trong dự án (nếu cải tổ dự án cũ) và **2–3 file/cơ chế lõi** mà Chủ dự án nên tự đọc kỹ hoặc tự tay mở rộng để hoàn toàn làm chủ.

---

## 3. Hồ Sơ Năng Lực & Phản Xạ Phỏng Vấn Chuyên Sâu *(Khi được yêu cầu)*

- **3–4 Điểm nhấn CV thực chất:** Nêu rõ bài toán, giải pháp kiến trúc/an toàn/tương thích môi trường và **chỉ đưa vào những số đo thực nghiệm có thật**.
- **10 Câu hỏi Chất vấn Kỹ thuật sâu:** Xoáy thẳng vào các quyết định và giới hạn thực tế ngay trong dự án này, kèm các ý trả lời cốt lõi (dẫn chứng thành phần cụ thể) và câu hỏi phụ đào sâu.

---

## 4. Phân Tầng Tri Thức 3 Cấp & Nén Tiến Hoá (Cơ Chế Tự Tiến Hoá Của Master OS)

Rà soát lại những quy tắc trong `.ai-memory/04-DOMAIN-RULES.md` và các va chạm thực tế vừa trải qua để phân loại đúng tầng:
1. **Cấp 1 — Cục bộ dự án (chỉ đúng với đề tài này):** Giữ nguyên tại `.ai-memory/04-DOMAIN-RULES.md`.
2. **Cấp 2 — Đặc thù nền tảng / công nghệ:** Chắt lọc thành 1 dòng gắn mã `[ENV:<slug>]` đưa vào `<MASTER_ROOT>/core/env/<stack>.md` *(trần `<= 40 dòng/file`, chỉ nạp khi dự án dùng đúng stack đó)*.
3. **Cấp 3 — Phổ quát liên dự án (Luật 2 Dự Án — Rule of 2):**
   - Chỉ đưa vào `<MASTER_ROOT>/core/GLOBAL-LESSONS.md` khi bài học **lặp lại từ dự án thứ 2 (`(x2+)`)** hoặc là lỗi **P0 / Bảo mật / UX chí mạng (`(x1-P0)`)**.
   - Dùng **mã ngữ nghĩa ngắn `[UNI:<slug>]`** (cấm dùng số thứ tự `[UNI-08]` để merge song song nhiều dự án không bao giờ đụng mã).
   - **Ngưỡng Nén & Thanh lọc (50/60 dòng):** Khi `GLOBAL-LESSONS.md` chạm `>= 50 dòng`, **bắt buộc gộp các dòng trùng ý**, hạ cấp chi tiết theo stack sang `core/env/` và loại bỏ dòng lỗi thời trước khi thêm mới (giữ cứng `<= 60 dòng`).
4. **Cổng Kiểm Duyệt 1 Lệnh (`evolve`):**
   - Gọi MCP `socratic_ops(action: "evolve")` hoặc chạy CLI đa nền tảng `node "<MASTER_ROOT>/engine/cli.mjs" evolve --project "<MASTER_ROOT>"` *(fallback Windows PowerShell: `powershell -NoProfile -ExecutionPolicy Bypass -File "<MASTER_ROOT>/scripts/sync-adapters.ps1" -Evolve`)* để tự kiểm tra trần dòng, trùng slug `[UNI:*]`/`[ENV:*]`, chống rò rỉ đường dẫn/secret cá nhân và tự biên dịch lại `dist/PORTABLE-WEB-MASTER.md` cho Chủ dự án duyệt trước khi commit/push.
