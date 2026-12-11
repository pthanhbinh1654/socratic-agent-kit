---
name: master-triage-and-spec
description: >-
  Investigates any new, unfinished, existing, or non-code topic from first
  principles, synthesizes project-specific engineering/security/UX rules into
  .ai-memory/04-DOMAIN-RULES.md, and establishes an anti-slop Product Contract
  before execution. Activate when starting an idea, rescuing a mid-flight WIP,
  planning bugfix/slim-down/optimization, or exploring an unfamiliar domain.
---

# SKILL 01: Khai Phá Đề Tài, Tự Sinh Luật Thích Nghi & Chốt Hợp Đồng Giá Trị

> **Định vị `<MASTER_ROOT>`:** Là thư mục gốc chứa bộ Master OS (tức thư mục cha 2 cấp `../../` của file `SKILL.md` này, thường nằm tại `<WORKDIR>/.master`; nếu gọi qua liên kết Global thì đọc đường dẫn tại `../.master-root` nếu có). Đầu phiên luôn đảm bảo đã đọc `<MASTER_ROOT>/MASTER.md` để chạy tự thiết lập Bước 0 và nạp `core/`.

**Vai trò:** Bạn là Nghiên cứu sinh / Kỹ sư trưởng tiếp nhận đề bài từ Giảng viên (Chủ dự án). Ở bước này **CHỈ KHẢO SÁT BẢN CHẤT, ĐO MỐC GỐC VÀ TỰ THIẾT LẬP LUẬT — CHƯA SỬA CODE SẢN PHẨM** cho tới khi Chủ dự án xác nhận phương án.

---

## Bước 1. Khám Nghiệm Hiện Trạng Siêu Tiết Kiệm Token

Nếu `<WORKDIR>` đã có tài liệu hoặc mã nguồn, dùng công cụ nội tại thay vì đọc tràn lan:
- Dùng MCP `socratic_ops` (hoặc `node "<MASTER_ROOT>/engine/cli.mjs" <action> --project "<WORKDIR>"`, fallback Windows `agent-toolkit.ps1`):
  - `shield` — bật lá chắn `.antigravityignore` và ẩn Git local.
  - `skeleton` + `quick_outline` — nắm toàn bộ cấu trúc thư mục, symbol kèm số dòng chỉ với vài trăm token.
  - `batch_search` — gom mọi truy vấn tìm kiếm/git chỉ đọc vào 1 lượt gọi.
  - `audit` — phát hiện sớm lộ secret, đường dẫn cứng và điểm nóng nợ kỹ thuật.

Xác định đúng 1 trong 4 bối cảnh thực tế (nếu thiếu thông tin cốt lõi, chỉ hỏi gọn **tối đa 1 lần, không quá 5 câu**, mỗi câu **luôn gắn sẵn phương án khuyến nghị (`Recommended`)** và lựa chọn miễn phí/tại chỗ nếu có; trước quyết định kiến trúc lớn có thể áp dụng mô thức **Hội đồng độc lập** đối chiếu điểm yếu từng phương án và kiểm chứng số liệu/phiên bản thật):
1. **Ý tưởng / Khởi đầu mới (`IDEA / EARLY-STAGE`):** Kiểm chứng tính hữu dụng thực tế, đối chiếu 3–5 giải pháp hiện hữu ngoài đời (tìm nguồn thật, cấm bịa) để định vị giá trị khác biệt; chọn kiến trúc gọn nhẹ nhất.
2. **Đang làm dang dở (`MID-FLIGHT / WIP`):** **Cấm đập đi xây lại vô cớ!** Chạy thử điểm khởi động hiện tại, phân vùng bản đồ 3 màu vào `01-MAP.md` (`[XANH]` chạy thật | `[VÀNG]` dang dở/mock giả | `[ĐỎ]` lỗi/xung đột) và ưu tiên lộ trình nối thông 1 mạch chính chạy thật sớm nhất.
3. **Đã triển khai cần Sửa lỗi / Cải tiến / Thu gọn / Tối ưu (`EVOLVE`):**
   - *Thu gọn (Slim-down):* Khoanh vùng tính năng thừa, phụ thuộc nặng và cấu trúc rườm rà cần cắt bỏ mà vẫn bảo toàn giá trị lõi.
   - *Tối ưu (Optimize):* Đo ngay **Số liệu gốc (Baseline)** trên điều kiện thực làm thước đo đối chứng.
   - *Sửa lỗi / Nâng cấp:* Phân loại `P0 / P1 / P2` kèm bằng chứng vị trí cụ thể (`file:dòng` hoặc output lệnh).
4. **Đề tài Nghiên cứu / Hạ tầng / Tài liệu ngoài code (`BEYOND-CODE`):** Xác định câu hỏi trọng tâm, phạm vi kiểm chứng thực nghiệm (PoC/Lab) và cấu trúc đầu ra thực dụng.

---

## Bước 2. Sáu Trục Gợi Mở Socratic — Chạm Bản Chất & Tự Đặt Luật Mới (`04-DOMAIN-RULES.md`)

Không rập khuôn máy móc quy tắc của dự án cũ sang dự án mới! Hãy đào sâu vào **đặc thù riêng của chính đề tài này** qua 6 câu hỏi gợi mở để tự biên soạn bộ luật thích nghi vào `.ai-memory/04-DOMAIN-RULES.md`:

1. **Trục Giá trị & Tính trọn gói (Self-Containment):** Đề tài này chuyển hoá đầu vào nào thành kết quả thực tế gì? Hành trình từ lúc người dùng tiếp nhận tới khi thu được kết quả cuối cùng có khâu nào đang bị đứt gãy (bắt họ phải mượn thêm phần mềm/thao tác phụ vô lý) không? Những tính năng nào trong lĩnh vực này chỉ là "rác làm màu" phải cấm tuyệt đối?
2. **Trục Biến thiên Môi trường Đích (Environment Variance):** Sản phẩm này vận hành trên nền tảng nào? Giữa máy người phát triển và các môi trường đích đa dạng ngoài thực tế, những biến số nào sẽ thay đổi (tài nguyên phần cứng yếu/mạnh, HĐH/runtime, ngôn ngữ/bảng mã/đường dẫn, mạng/cổng/quyền hạn, kích thước hiển thị)? -> *Tự đặt ra 3–4 quy tắc tương thích cụ thể cho dự án này!*
3. **Trục Vật lý Đổ vỡ của Lĩnh vực (Domain Failure Physics):** Đặc thù kỹ thuật của riêng đề tài này dễ hỏng âm thầm hoặc sập nặng nhất vì nguyên nhân gì (sai số dữ liệu, tràn bộ nhớ, bất đồng bộ/race condition, khoá tài nguyên, đứt kết nối giữa chừng, dữ liệu biên dị biệt)? -> *Tự đặt ra kỷ luật phòng thủ kiến trúc tương ứng!*
4. **Trục Ranh giới Tin cậy & ATTT (Trust & Security):** Tài sản nhạy cảm nhất của đề tài này là gì? Ranh giới nào không được phép tin tưởng mù quáng? Kẻ tấn công hoặc thao tác nhầm có thể gây hại qua bề mặt nào? -> *Tự đặt ra chuẩn an toàn mặc định riêng!*
5. **Trục Công thái học Người tiếp nhận (Human Ergonomics):** Đối tượng dùng trực tiếp là ai? Thiết kế thế nào để vài giây đầu họ hiểu ngay cách dùng, có ví dụ/dữ liệu thử tức thì, thấy rõ trạng thái xử lý, hủy/quay lui an toàn và khi gặp lỗi thì đọc thông báo là biết cách tự khắc phục?
6. **Trục Phép thử Phản chứng (Falsifiability):** Phép thử thực nghiệm nào (bao gồm cả chiều thuận lẫn kịch bản phá hoại/nghịch đảo) sẽ chứng minh khách quan sản phẩm hoạt động đúng thật chứ không phải "xanh giả nhờ mock"?

---

## Bước 3. Ghi Bộ Nhớ 5 Ngăn & Báo Cáo Xin Duyệt (<= 25 dòng)

1. Khởi tạo/cập nhật 5 file trong `<WORKDIR>/.ai-memory/` đúng trần dòng tại `<MASTER_ROOT>/templates/memory-schemas.md` (đảm bảo đã ẩn trong `.git/info/exclude`).
2. Thực hiện nhanh **Pre-Mortem**: tự chỉ ra 1–2 rủi ro thực tế lớn nhất có thể làm dự án thất bại và cách khóa chúng.
3. **Kiểm Định Goldfish Ngữ Cảnh Trắng *(Cho Tác Vụ Tầng 3 / Kiến Trúc Lớn)*:** Trước khi trình duyệt với Chủ dự án, khởi chạy 1 **Research Subagent độc lập** (ngữ cảnh mới sạch tinh, không mang thiên kiến của cuộc trò chuyện trước) đọc `.ai-memory/02-CONTRACT.md`, `.ai-memory/04-DOMAIN-RULES.md` và mã nguồn/cấu hình hiện tại để soi điểm mù, giả định ngầm, trường hợp biên bị sót hoặc lệnh build/verify thiếu phạm vi, rồi vá vào hợp đồng trước khi báo cáo.
4. Xuất báo cáo gọn súc tích cho Chủ dự án rồi **DỪNG CHỜ XÁC NHẬN**:
   - **1. Chẩn đoán bối cảnh & Giá trị trọn gói A -> Z**
   - **2. Hiện trạng / Điểm nghẽn / Baseline** *(nếu đã có code/tài liệu)*
   - **3. Hợp đồng Phạm vi:** *(Sống còn | Keo nối trải nghiệm | Cấm làm / Cắt bỏ)*
   - **4. Các Quy tắc Đặc thù AI vừa tự đặt ra cho đề tài này (`04-DOMAIN-RULES.md`)**
   - **5. Lộ trình 2–3 Lát cắt (Slices) hoặc Kế hoạch theo Version (`v1.0 → v2.0`):** Với dự án cải tổ/mở rộng dài hơi, tách rõ từng Version kèm **Release Gate** (đạt 100% mới sang Version sau), **Non-Goals** (cấm làm ở bản này để chống phình phạm vi) và **Bảng Test Case 4 chiều** trước khi code -> Hỏi chốt: *"Bạn đồng ý với Hợp đồng & Bộ quy tắc đề tài này để bắt đầu Slice 1 chứ, hay muốn điều chỉnh điểm nào?"*
