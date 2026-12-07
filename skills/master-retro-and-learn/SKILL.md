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

## 1. Hoàn Thiện Tài Liệu & Bao Bì Chuẩn Sản Phẩm Thật

1. **`README.md` Thực dụng & Minh bạch (Kiểm chứng lại mọi lệnh hướng dẫn):**
   - **Định vị 10 giây ngay đầu trang:** Giải quyết bài toán gì, cho ai, hình ảnh/sơ đồ luồng trực quan, kèm nhận định trung thực *khi nào phù hợp dùng sản phẩm này và khi nào nên chọn hướng khác*.
   - **Triển khai nhanh & Phạm vi tương thích:** Các bước ngắn nhất để người mới chạy được ngay, nêu rõ điều kiện môi trường/cấu hình đã kiểm chứng.
   - **Mô hình An toàn & Giới hạn đã biết (Security & Known Limitations)** cùng cách xử lý 3–5 tình huống vướng mắc phổ biến.
2. **Kiểm tra vệ sinh lần cuối:** Chạy `agent-toolkit.ps1 -Action audit -ProjectDir "<WORKDIR>"` đảm bảo 0 lỗi, `.gitignore` và mẫu cấu hình sạch sẽ, `.ai-memory/` không bị lọt vào lịch sử Git.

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

## 4. Phân Tầng Tri Thức 2 Cấp (Cơ Chế Tiến Hoá Của Master OS)

Rà soát lại những quy tắc trong `.ai-memory/04-DOMAIN-RULES.md` và các va chạm thực tế vừa trải qua:
- **Cấp Cục bộ (Chỉ đúng với riêng đề tài này):** Giữ nguyên tại `.ai-memory/04-DOMAIN-RULES.md`.
- **Cấp Phổ quát (Nguyên lý mới giúp tránh bẫy cho nhiều dự án tương lai):** Chắt lọc thành **1 dòng sắc gọn** (gắn nhãn `[UNIVERSAL]` hoặc `[ENV:<Nền_tảng>]`) bổ sung vào `<MASTER_ROOT>/core/GLOBAL-LESSONS.md` (giữ tổng dung lượng `<= 60 dòng`, gộp ý trùng nếu cần) và thông báo rõ cho Chủ dự án biết hệ thống vừa tích luỹ thêm kinh nghiệm gì.
