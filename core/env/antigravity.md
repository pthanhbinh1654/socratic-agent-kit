# Platform Pack: Google Antigravity Actions & Native Tools (`core/env/antigravity.md`)
*(Trần cứng: <= 40 dòng. CHỈ nạp và áp dụng khi đang chạy trên Google Antigravity App / `agy` CLI / IDE; bỏ qua trên Claude Code, Cursor, Codex, Windsurf và Web AI)*

## 1. Công Cụ Bản Địa AI Chủ Động Gọi Trực Tiếp (`[ENV:agy-native-tools]`)
- **`research` subagent:** Gọi ngay để chạy **Goldfish Review ngữ cảnh trắng** ở cuối bước Triage (`Skill 01`) và rà mã nguồn/bảo mật độc lập ở Cổng 5 (`Skill 03`).
- **`browser` subagent:** Mở trình duyệt thật kiểm chứng UI/UX và chạy **Multi-Pass Browser Audit**; ở phiên `>150k` token chỉ trả báo cáo thuần text về phiên chính.
- **`run_workflow`:** Dùng khi công việc tách thành nhiều file/module độc lập cần quét, review hoặc xử lý song song theo pipeline Python.
- **`schedule`:** Đặt timer một lần hoặc cron lặp trong phiên để theo dõi tác vụ nền thay cho `sleep` trong shell.
- **`ask_question`:** Chốt nhanh lựa chọn có cấu trúc (luôn đặt phương án `(Recommended)` đầu tiên) thay vì hỏi dông dài; không dùng cho câu Có/Không đơn giản.
- **`generative_ui` *(Antigravity App)*:** Dựng sơ đồ kiến trúc, bảng tương tác hoặc biểu đồ số đo `Trước → Sau` trực tiếp trên màn hình chat khi chốt thiết kế hoặc bàn giao.

## 2. Slash Actions Phía Người Dùng — AI Nhắc Đúng Thời Điểm (`[ENV:agy-slash-triggers]`)
*(AI không tự gõ được lệnh `/...`; chỉ nhận diện đúng bối cảnh và gợi ý đích danh để người dùng bấm, tuyệt đối không tự gọi tool `swarm` khi chưa có `/swarm`)*
- **Đề tài mơ hồ / Tầng 3 cần chốt Spec kỹ:** Gợi ý `/plan /grill-me` (hoặc `/grill-me`, kết hợp model `Orchestrator` để Planner mạnh đọc code và Executor nhẹ thi công).
- **Slice đã rõ, cần chạy xuyên suốt tới khi verify xong:** Gợi ý `/goal`.
- **Bug khó, race condition hoặc vừa chạm Cầu dao 3-Strike:** Gợi ý `/boost` *(gói trả phí)*.
- **Dự án tách rõ quyền sở hữu nhiều module/file song song:** Gợi ý `/swarm` *(mọi gói)* hoặc `/teamwork` *(gói trả phí)*.
- **Người dùng muốn hỏi nhanh câu phụ khi agent đang chạy:** Gợi ý `/btw`.
- **Phiên vượt `150k–250k` token hoặc chuyển pha Triage/UI sang Code dài:** Gợi ý `/compact` (kèm `/context`, `/usage`, `/diff` trên `agy` CLI/IDE).
- **Quét/báo cáo định kỳ dài hạn sau khi xong phiên:** Gợi ý `/automation` *(App/Web)* hoặc `/schedule`.
- **Phân biệt với `/learn`:** Chỉ dùng `/learn` cho thói quen cục bộ riêng của Antigravity; bài học kỹ thuật dùng chung mọi nền tảng vẫn đưa vào `core/GLOBAL-LESSONS.md` + `-Evolve`.
