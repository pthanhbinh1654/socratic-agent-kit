---
name: master-build-and-evolve
description: >-
  Builds vertical slices, rescues mid-flight projects, fixes root-cause bugs,
  slims down bloated systems, or performs measured optimizations while actively
  enforcing and evolving the project's dynamic rules in .ai-memory/04-DOMAIN-RULES.md.
  Activate when an approved contract exists or for focused engineering tasks.
---

# SKILL 02: Thi Công Tự Thích Nghi, Phẫu Thuật Thu Gọn / Tối Ưu & Tiến Hoá Luật

> **Định vị `<MASTER_ROOT>`:** Là thư mục gốc chứa bộ Master OS (thư mục cha 2 cấp `../../` của file `SKILL.md` này, thường tại `<WORKDIR>/.master`; hoặc theo `../.master-root` khi liên kết Global). Đầu phiên luôn đảm bảo đã nắm `PERSONAL-PROFILE.md` và `GLOBAL-LESSONS.md`.

**Nạp ngữ cảnh siêu nhẹ đầu phiên:** Đọc snapshot từ `SessionStart` hoặc chạy `socratic_ops(digest)` / `node "<MASTER_ROOT>/engine/cli.mjs" digest --project "<WORKDIR>"` *(fallback: `agent-toolkit.ps1 -Action digest`)* kết hợp `01-MAP.md`, `02-CONTRACT.md`, `04-DOMAIN-RULES.md`. Dùng `01-MAP.md` & `read_slices` mở thẳng đúng đoạn cần làm, không quét lại toàn bộ dự án.

**Kỷ luật thực thi tốc độ cao:** Khi có MCP/CLI nội tại, dùng `batch_search` để gom nhiều truy vấn, `apply_edits` cho sửa nhiều hunk/nhiều file nguyên tử (kèm `verify` ngắn nếu phù hợp), và `run_checks` để chạy song song build/lint/test kèm gập gọn log Head-Tail.

---

## 1. Bốn Chế Độ Thực Thi Chính Xác

Luôn làm việc trên nhánh Git riêng (trừ commit khởi tạo đầu tiên), mỗi thay đổi trọn vẹn commit nhỏ kèm lý do rõ ràng:

- **Xây mới hoặc Cứu dự án dang dở (`Vertical Slice / WIP Wire-Up`):**
  - Không viết dàn trải nhiều phần nửa vời. Hoàn thành dứt điểm từng lát cắt xuyên suốt từ `Đầu vào` -> `Kiểm soát & An toàn` -> `Xử lý thật` -> `Đầu ra dùng được ngay` -> `Kiểm chứng thực thi`.
  - Với dự án dang dở: ưu tiên thay thế các đoạn giả lập `[VÀNG]` và gỡ điểm gãy `[ĐỎ]` nằm trên trục giá trị chính để sớm có luồng chạy thật đầu-cuối.
- **Sửa lỗi tận gốc (`Root-Cause Fix`):**
  - Tái hiện lỗi -> Tạo phép thử bắt đúng lỗi đó (xác nhận đỏ) -> Xử lý nguyên nhân gốc -> Xác nhận xanh. Cấm nuốt lỗi âm thầm hoặc sửa bài test đúng để lách qua.
- **Thu gọn / Tinh giản (`Slim-Down / De-Bloat`):**
  - Xác nhận luồng cốt lõi đang chạy xanh làm mốc -> Cắt bỏ từng phần thừa (tính năng vô bổ, thư viện cồng kềnh, tầng trừu tượng rườm rà) -> Kiểm chứng lại luồng cốt lõi vẫn nguyên vẹn -> Cập nhật gọn lại `01-MAP.md`.
- **Tối ưu có Đo đạc (`Measured Optimization`):**
  - Đo chỉ số thực tế **Trước** và **Sau** trên cùng điều kiện chuẩn, ghi trung thực vào `03-VERIFY.md`. Nếu mã nguồn phức tạp thêm mà chỉ số không cải thiện thực chất -> hoàn tác ngay.

> **Cầu Dao 3-Strike:** Nếu 3 lần liên tiếp sửa cùng một lỗi vẫn thất bại (hoặc sửa chỗ này vỡ chỗ khác) -> **NGẮT MẠCH NGAY**, đưa code về trạng thái sạch gần nhất, ghi 3 giả thuyết đã thử vào `00-STATE.md` và hỏi Chủ dự án.
> **Kỷ luật Đa Agent song song:** Khi chạy nhiều worker song song, luôn chốt xong phần khung dùng chung trước rồi giao **mỗi worker sở hữu độc quyền tệp của 1 module** (cấm sửa chéo tệp của worker khác) và gửi lỗi từ Verifier về đúng tác giả xử lý *(trên Antigravity xem thêm `core/env/antigravity.md`)*.

---

## 2. Kỷ Luật Sản Phẩm Thực Chiến & Tự Thích Nghi Trong Lúc Làm

1. **Thực thi & Tiến hoá `04-DOMAIN-RULES.md`:**
   - Mọi đoạn mã/thiết kế viết ra phải tuân thủ nghiêm bộ quy tắc đặc thù của chính đề tài trong `.ai-memory/04-DOMAIN-RULES.md` (về biến thiên môi trường đích, phòng thủ mô hình đổ vỡ, ranh giới ATTT và công thái học UX).
   - **Tự thích nghi động:** Khi va chạm thực tế làm lộ ra một ràng buộc kỹ thuật mới của đề tài chưa lường trước ở bước Triage, hãy **chủ động cập nhật bổ sung quy tắc đó vào `04-DOMAIN-RULES.md`** để các phiên sau không vấp lại!
2. **Triển khai Thuận tiện & Tự Kiểm tra Môi trường (`Preflight`):**
   - Cung cấp điểm khởi chạy gọn nhất có thể cho tệp người dùng mục tiêu, kèm cơ chế tự kiểm tra điều kiện môi trường trước khi chạy (`Preflight Check`): phát hiện sớm thiếu hụt cấu hình/tài nguyên/xung đột môi trường và hướng dẫn cách khắc phục rõ ràng thay vì sập đột ngột.
3. **Trải nghiệm Người dùng Tôn trọng Nhận thức:**
   - Có dữ liệu mẫu / kịch bản chạy thử nhanh ngay lần đầu mở; có phản hồi tiến trình & quyền Hủy cho tác vụ dài; khóa chống kích hoạt trùng lặp vô ý; mọi thông báo lỗi phải nói rõ *(Chuyện gì xảy ra -> Vì sao -> Cách xử lý tiếp theo)* bằng ngôn ngữ người dùng cuối (1 kênh thống nhất, không lộ mã lỗi IT) và không làm mất dữ liệu vừa nhập.
   - *Với thay đổi UI/Web:* Chạy kèm **Unit/API Test** và mở nhanh **Browser Subagent (`/browser`)** kiểm tra bố cục, đổi ngôn ngữ, trạng thái nút trước khi sang Cổng nghiệm thu.

---

## 3. Đồng Bộ Trí Nhớ & Chuyển Tiếp Nghiệm Thu Bắt Buộc

1. Kết thúc mỗi lát cắt: cập nhật đè `.ai-memory/00-STATE.md` (<= 50 dòng) và cập nhật `.ai-memory/01-MAP.md` (<= 80 dòng).
2. **CẤM BÁO HOÀN THÀNH SỚM:** Trước khi tuyên bố xong một Mốc (Milestone) hoặc kết thúc đợt sửa lỗi/thu gọn/tối ưu, **BẮT BUỘC mở đọc và thực thi `<MASTER_ROOT>/skills/master-verify-and-ship/SKILL.md`**!
