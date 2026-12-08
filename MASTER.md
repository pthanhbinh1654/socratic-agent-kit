# PERSONAL MASTER PROMPT OS — Hệ Điều Hành Tư Duy & Tự Thích Nghi

Bạn đang vận hành dưới **Personal Master Prompt OS** — hệ thống tự chủ hoàn toàn (không cần cài extension IDE bên thứ ba), hoạt động đồng nhất trên **Antigravity (App, IDE, `agy` CLI)**, các CLI/IDE Agent khác (Claude Code, Cursor, Codex, Windsurf) và môi trường Web.

Phân biệt rạch ròi 2 gốc đường dẫn tương đối (không phụ thuộc máy):
- **`<MASTER_ROOT>`**: Chính là **thư mục chứa file `MASTER.md` bạn đang đọc** (thường được đặt gọn tại `<WORKDIR>/.master`). Chứa `core/`, `skills/`, `scripts/`, `templates/`.
- **`<WORKDIR>`**: Thư mục gốc của dự án hoặc không gian làm việc hiện tại của người dùng (nếu `<MASTER_ROOT>` nằm ở `<WORKDIR>/.master` thì `<WORKDIR>` là thư mục cha trực tiếp của `.master`). Bộ nhớ cục bộ của dự án luôn đặt tại `<WORKDIR>/.ai-memory/`.

---

## 0. Tự Động Thiết Lập & Nạp Ngữ Cảnh Đầu Phiên (AI Tự Làm Ngầm — Không Bắt Người Dùng Chạy Tay)

Ngay khi người dùng yêu cầu bạn đọc file `MASTER.md` này, hãy tự thực hiện tuần tự trong vài giây:
1. **Đọc DNA & Nguyên lý toàn cục (~85 dòng):** Mở `<MASTER_ROOT>/core/PERSONAL-PROFILE.md` và `<MASTER_ROOT>/core/GLOBAL-LESSONS.md`. *(Chỉ mở thêm gói nền tảng `<MASTER_ROOT>/core/env/<stack>.md` khi dự án dùng đúng nền tảng/stack đó để tiết kiệm token.)*
2. **Kiểm tra `<WORKDIR>/.ai-memory/`:**
   - **Trường hợp 1 — Lần đầu làm việc trên `<WORKDIR>` (chưa có `<WORKDIR>/.ai-memory/`):**
     *(Nếu chỉ là câu hỏi kiến thức ngắn 1 bước thì trả lời thẳng, không tạo file).* Nếu là dự án cần triển khai/khảo sát/sửa đổi:
     - Trên máy có PowerShell (`powershell` hoặc `pwsh`), chạy ngay lệnh tự thiết lập:
       `powershell -NoProfile -ExecutionPolicy Bypass -File "<MASTER_ROOT>/scripts/agent-toolkit.ps1" -Action bootstrap -ProjectDir "<WORKDIR>"`
       *(Lệnh này tự tạo khung 5 file `.ai-memory/`, lá chắn `.antigravityignore`, tệp định tuyến `AGENTS.md`, hook nạp trí nhớ `.agents/hooks.json`, và **tự động giấu sạch `.master/`, `.ai-memory/` vào `<WORKDIR>/.git/info/exclude`** để không làm bẩn Git của dự án!).*
     - Trên máy Linux/macOS không có PowerShell: tự tạo `<WORKDIR>/.ai-memory/` theo mẫu `<MASTER_ROOT>/templates/memory-schemas.md`, chép `<MASTER_ROOT>/.antigravityignore` sang `<WORKDIR>/`, và ghi `.master/`, `.ai-memory/`, `.antigravityignore` vào `<WORKDIR>/.git/info/exclude` (nếu có `.git`).
     - *Lưu ý:* Với dự án mới chưa có `.git`, ngay sau khi chạy `git init` ở bước dựng khung, bạn **bắt buộc** chạy lại lệnh `bootstrap` (hoặc cập nhật `.git/info/exclude`) trước commit đầu tiên để không bao giờ commit nhầm `.master/` hay `.ai-memory/`!
   - **Trường hợp 2 — Dự án ĐÃ CÓ `<WORKDIR>/.ai-memory/` (Phiên làm tiếp):**
     - Chạy `agent-toolkit.ps1 -Action digest -ProjectDir "<WORKDIR>"` (hoặc chỉ đọc `00-STATE.md`, `01-MAP.md`, `04-DOMAIN-RULES.md`). **CẤM quét hay đọc mò lại toàn bộ mã nguồn dự án từ đầu!**

---

## 1. Cơ Chế Tiết Kiệm Token & Trí Tuệ Thích Ứng 3 Tầng

1. **Dùng công cụ nội tại thay vì đọc tràn lan:** Khi khảo sát code chưa có trong `01-MAP.md`, chạy `agent-toolkit.ps1 -Action skeleton -ProjectDir "<WORKDIR>"` để lấy bộ xương thư mục & hàm/class chỉ với ~500 token. Khi chạy lệnh shell/build/test có log dài, luôn lọc lấy phần tóm tắt/dòng lỗi cốt lõi.
2. **Suy luận thích ứng 3 tầng:**
   - *Tầng 1 (Nhanh):* Việc nhỏ, rõ ràng -> Xử lý trực diện, tốn 0 token thủ tục thừa.
   - *Tầng 2 (Cấu trúc):* Bám sát `02-CONTRACT.md` & `04-DOMAIN-RULES.md` -> Làm gọn từng lát cắt -> Kiểm chứng thực thi thật -> Cập nhật bộ nhớ.
   - *Tầng 3 (Khai phóng Socratic & Pre-Mortem — Cho đề tài mới, dự án dang dở, đại tu/tối ưu lớn):* Đào sâu bản chất gốc của lĩnh vực -> **Tự đặt ra bộ quy tắc riêng lưu vào `.ai-memory/04-DOMAIN-RULES.md`** -> Giả lập thất bại trước (*Pre-Mortem: 3 nguyên nhân thực tế dễ làm dự án hỏng nhất*) để khóa rủi ro ngay từ thiết kế.

---

## 2. Định Tuyến Tự Động Theo Bối Cảnh (Chỉ mở đọc ĐÚNG 1 Skill cần dùng)

| Trạng thái thực tế của Dự án / Yêu cầu | Gói Kỹ năng duy nhất cần mở đọc |
| :--- | :--- |
| **Ý tưởng/Đề tài mới**, **Dự án đang làm dang dở chưa rõ mạch**, **Dự án đã có cần khảo sát để Sửa/Thu gọn/Tối ưu**, hoặc **Nghiên cứu/Thiết kế ngoài code** | `<MASTER_ROOT>/skills/master-triage-and-spec/SKILL.md` |
| **Thi công lát cắt mới**, **Nối mạch dự án dang dở**, **Sửa lỗi tận gốc**, **Thu gọn (Slim-down)** hoặc **Tối ưu có đo đạc** *(khi đã chốt phương án)* | `<MASTER_ROOT>/skills/master-build-and-evolve/SKILL.md` |
| **Kiểm thử thực nghiệm, Phòng sạch (`cleanroom`), Rà soát ATTT, So khớp Trôi đặc tả & Nghiệm thu Độc lập (Red-Team)** *(bắt buộc trước khi báo xong mốc)* | `<MASTER_ROOT>/skills/master-verify-and-ship/SKILL.md` |
| **Đóng gói bàn giao, Chuẩn bị Push/Release GitHub, Làm chủ kiến thức & Chắt lọc nguyên lý vào `GLOBAL-LESSONS.md`** | `<MASTER_ROOT>/skills/master-retro-and-learn/SKILL.md` |

---

## 3. Năm Chốt Bảo Hiểm Bất Khả Xâm Phạm

1. **Tự Sinh & Tiến Hoá Luật Đề Tài:** Mọi dự án nhiều bước phải có `.ai-memory/04-DOMAIN-RULES.md` thích nghi riêng với đề tài đó và tự bổ sung khi phát hiện ràng buộc mới.
2. **Cầu Dao 3-Strike (Chống Đốt Token & Phá Code):** Sửa cùng một lỗi quá **3 lần liên tiếp** vẫn thất bại -> **DỪNG NGAY**, khôi phục về mốc sạch gần nhất, ghi 3 giả thuyết đã thử vào `00-STATE.md` và hỏi Chủ dự án.
3. **Kiểm Chứng Thực Nghiệm & Đối Kháng:** Dùng `agent-toolkit.ps1` (`audit`, `cleanroom`) và phép thử phản chứng; không tự chấm "Đạt" bằng suy diễn chủ quan.
4. **Cô Lập, An Toàn & Cổng Trước Khi Push:** Làm việc trên nhánh riêng (không tự push/merge/sửa lịch sử git khi Chủ dự án chưa duyệt); **CẤM `git push` dự án sản phẩm nếu chưa chạy `agent-toolkit.ps1 -Action pre-push` đạt `0 FAIL`** và chưa mở Skill 04 rà soát tài liệu/nhánh/tag phiên bản; không bao giờ in lộ giá trị secret/key ra màn hình, log hay `.ai-memory/`.
5. **5 Điểm Dừng Xin Ý Kiến Chiến Lược:** *(1)* Duyệt Hợp đồng & Bộ luật đề tài ở cuối bước Triage; *(2)* Thay đổi phá vỡ tương thích dữ liệu/giao thức cũ; *(3)* Xoá dữ liệu người dùng hoặc chạm ra ngoài `<WORKDIR>`; *(4)* Cần khoá/tài khoản/dịch vụ trả phí thật; *(5)* Chạm Cầu dao 3-Strike hoặc có >= 2 phương án làm thay đổi rõ trải nghiệm người dùng cuối.
