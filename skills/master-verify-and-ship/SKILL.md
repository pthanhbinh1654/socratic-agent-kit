---
name: master-verify-and-ship
description: >-
  Executes built-in toolkit audits, isolated cleanroom cold-start verification,
  real end-to-end & domain-specific falsification tests from 04-DOMAIN-RULES.md,
  Spec-Drift checks, and an independent Zero-Trust Red-Team review. Activate
  before closing any milestone or when auditing quality, UX, and security.
---

# SKILL 03: Kiểm Chứng Thực Nghiệm, Phòng Sạch & Nghiệm Thu Đối Kháng (Red-Team)

> **Định vị `<MASTER_ROOT>`:** Là thư mục gốc chứa bộ Master OS (thư mục cha 2 cấp `../../` của file `SKILL.md` này, thường tại `<WORKDIR>/.master`; hoặc theo `../.master-root` khi liên kết Global).

**Nguyên tắc cốt lõi:** Không cần extension IDE bên ngoài — dùng chính bộ công cụ nội tại và thực nghiệm đối kháng để chứng minh chất lượng. *"Test xanh nhờ giả lập (mock) mà chạy môi trường thật gặp lỗi = CHƯA ĐẠT."*

---

## CỔNG 1: Kiểm Toán Công Cụ Nội Tại + Phân Tích Tĩnh + Phòng Sạch (`Cleanroom`)

1. **Quét kỷ luật & điểm mù bằng Toolkit nội tại:**
   - Chạy: `powershell -ExecutionPolicy Bypass -File "<MASTER_ROOT>\scripts\agent-toolkit.ps1" -Action audit -ProjectDir "<WORKDIR>"`
   - Xử lý sạch mọi cảnh báo `[FAIL]` (vượt trần dòng bộ nhớ, thiếu ẩn Git, lộ thông tin nhạy cảm) và rà soát nghiêm túc các điểm `[WARN]` (khối bắt lỗi rỗng nuốt lỗi, file phình quá lớn, đường dẫn đóng cứng, lệnh gọi không an toàn, vết `TODO/MOCK` bỏ quên).
2. **Kiểm tra tĩnh bản địa:** Chạy trình biên dịch / type-checker / linter sẵn có của ngôn ngữ/nền tảng dự án đạt 0 lỗi (cấm tắt cảnh báo hàng loạt để làm đẹp kết quả).
3. **Thử nghiệm Phòng Sạch Cô Lập (`Clean-Room Cold Start`):**
   - Dùng `agent-toolkit.ps1 -Action cleanroom -ProjectDir "<WORKDIR>" -TestCommand "<lệnh khởi tạo/test nhanh>"` (hoặc môi trường cô lập tương đương) để kiểm chứng sản phẩm chạy tốt trên thư mục sạch có đường dẫn khắc nghiệt, hoàn toàn không dựa dẫm vào cấu hình cá nhân hay cache cũ trên máy dev.

---

## CỔNG 2: Thực Thi Luồng Thật Đầu-Cuối (Real E2E — Không Mock Luồng Chính)

Chạy sản phẩm thật từ điểm chạm đầu tiên của người dùng tới kết quả đầu ra cuối cùng cho mọi mục tiêu `SỐNG CÒN` trong `.ai-memory/02-CONTRACT.md`. Kiểm tra trực tiếp kết quả sinh ra có trọn vẹn, đúng định dạng và dùng được ngay hay không.

---

## CỔNG 3: Phép Thử Phản Chứng & Biến Thiên Theo `04-DOMAIN-RULES.md`

Mở `.ai-memory/04-DOMAIN-RULES.md` và thực thi bằng thật các **Phép thử Phản chứng (Falsification Tests)** cùng các kịch bản khắc nghiệt của riêng đề tài đó:
- Đưa vào dữ liệu biên, dữ liệu rỗng, dữ liệu hỏng/bị sửa đổi hoặc ký tự dị biệt xem hệ thống có phát hiện và từ chối an toàn không.
- Mô phỏng điều kiện môi trường bất lợi đã nhận diện của đề tài (xung đột tài nguyên/cổng, thiếu file cấu hình, thao tác lặp nhanh/hủy giữa chừng, giải phóng sạch tài nguyên không rò rỉ tiến trình hay khoá cứng file).

---

## CỔNG 4: Rà Soát ATTT Đặc Thù & Đối Chiếu Trôi Đặc Tả (`Spec-Drift`)

1. **So khớp Hợp đồng (`02-CONTRACT.md`):** Có mục tiêu cốt lõi hay keo nối trải nghiệm nào chưa đạt không? Có chi tiết thừa/rác nào trong danh sách `CẤM LÀM / CẮT BỎ` vô tình lọt vào không?
2. **Kiểm chứng ATTT:** Thử nghiệm phá vỡ các ranh giới tin cậy đã xác lập trong `04-DOMAIN-RULES.md`; đảm bảo 0% thông tin bí mật hay chi tiết nội bộ nhạy cảm bị rò rỉ ra giao diện, log hoặc lịch sử phiên bản.

---

## CỔNG 5: Nghiệm Thu Độc Lập Chống Thiên Kiến (Zero-Trust Red-Team)

Xoá bỏ tâm lý *"tự viết tự khen"*:
- **Khi nền tảng hỗ trợ Subagent (như Antigravity IDE / App / `agy` CLI, Claude Code):**
  - **BẮT BUỘC khởi chạy 1 Subagent độc lập (ngữ cảnh mới sạch tinh)** đóng vai *Khách hàng khó tính & Kiểm toán viên Red-Team*.
  - Giao đề bài đối kháng: *"Đọc `.ai-memory/02-CONTRACT.md` và `04-DOMAIN-RULES.md`, sau đó trực tiếp chạy thử và soi sản phẩm trong `<WORKDIR>`. Hãy xuất phát từ giả định bản bàn giao này vẫn còn ít nhất 3 điểm hỏng ẩn, lỗ hổng an toàn hoặc trải nghiệm gây bực mình cho người dùng cuối — hãy tìm bằng chứng chỉ ra chúng."*
- **Khi nền tảng không có Subagent:** Chuyển sang tư duy **Đảo Ngược Giả Định (Zero-Trust Inversion)**, tự vạch ra và kiểm tra ít nhất 3 điểm yếu dễ khiến khách hàng phàn nàn nhất.

### Vòng Lặp Khắc Phục & Khung Báo Cáo Chuẩn (<= 20 dòng)
- Còn lỗi thực tế hoặc điểm gây ức chế UX -> ghi vào `03-VERIFY.md`, sửa tận gốc (tuân thủ **Cầu dao 3-Strike**) và kiểm chứng lại cổng tương ứng.
- Khi cả 5 Cổng đều vượt qua bằng chứng thật: cập nhật `00-STATE.md` & `03-VERIFY.md`, báo cáo gọn cho Chủ dự án gồm: **(1) Bằng chứng vượt 5 Cổng (+ Số đo Trước -> Sau nếu có)**, **(2) Các điểm Red-Team đã bắt & xử lý sạch**, **(3) Các commit đã tạo & Điểm cần Chủ dự án quyết định tiếp**.
