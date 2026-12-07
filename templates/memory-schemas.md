# Kiến Trúc Bộ Nhớ Phân Tầng & Tự Thích Nghi (`<WORKDIR>/.ai-memory/`)

> **Nguyên tắc thiết kế (Thay thế hoàn toàn các Memory Extension ngoài):**
> - **Ẩn tuyệt đối khỏi Git:** Luôn nằm trong `<WORKDIR>/.git/info/exclude`.
> - **Trần dòng cứng (Hard Caps):** Được kiểm tra tự động bởi `agent-toolkit.ps1 audit`. Khi đầy phải **nén/ghi đè thông tin cũ**, giữ tổng dung lượng nạp đầu phiên luôn nhỏ gọn (`< 1.200 tokens`).
> - **Ngăn số `04-DOMAIN-RULES.md` là Trái Tim Tự Thích Nghi:** Nơi AI tự suy luận và thiết lập các quy luật riêng cho từng đề tài mới lạ mà không cần sửa bộ prompt gốc.

---

## 1. `00-STATE.md` (TỐI ĐA 50 DÒNG — Bảng điều khiển tức thời, chỉ ghi đè)
```markdown
# TRẠNG THÁI HIỆN TẠI (Cập nhật: YYYY-MM-DD)

## 1. Định danh & Giai đoạn
- **Đề tài / Dự án:** [Tên] - [1 câu giá trị thực tế cốt lõi]
- **Bối cảnh:** `[IDEA / EARLY-STAGE / MID-FLIGHT-WIP / EVOLVE-SLIM-OPT / BEYOND-CODE]`
- **Nhánh / Môi trường:** `[nhánh git & nền tảng đích]` | **Skill hiện tại:** `[triage / build / verify / retro]`

## 2. Tiến độ Lát cắt (Slices)
- [x] Slice 1: [Đã xong & qua cổng Verify]
- [ ] **ĐANG LÀM -> Slice 2:** [Mô tả cụ thể việc đang làm + file đang tác động]
- [ ] Slice 3: [Mục tiêu kế tiếp]

## 3. Hành động ngay khi mở phiên mới
1. [Bước cụ thể 1 - chỉ rõ đường dẫn file cần mở]
2. [Bước cụ thể 2]

## 4. Điểm chờ Chủ dự án chốt / Cảnh báo 3-Strike
- [Không có / Hoặc câu hỏi chiến lược ngắn gọn]

## 5. Lệnh chuẩn đã xác minh
- **Khởi chạy / Thực thi:** `[lệnh 1 chạm]`
- **Kiểm chứng / Test:** `[lệnh kiểm thử]`
```

---

## 2. `01-MAP.md` (TỐI ĐA 80 DÒNG — Bản đồ cấu trúc & Hiện trạng 3 màu)
```markdown
# BẢN ĐỒ KIẾN TRÚC & HIỆN TRẠNG (Chống đọc lại từ đầu)

## 1. Nền tảng & Điểm vào (Entry Points)
- **Stack / Công cụ cốt lõi:** `[Phiên bản & thành phần chính]`
- **Entry Points:** `[Điểm khởi chạy chính]`, `[Preflight / Khởi tạo]`

## 2. Bản đồ Thành phần (`[XANH]` Chạy thật | `[VÀNG]` Dang dở/Giả lập | `[ĐỎ]` Lỗi/Thừa cần dọn)
- `[XANH]` `path/or/moduleA` - [Vai trò 1 dòng]
- `[VÀNG]` `path/or/moduleB` - [Phần nào đang dở / tạm bợ]
- `[ĐỎ]` `path/or/moduleC` - [Điểm gãy hoặc phần thừa chờ thu gọn]

## 3. Luồng Giá trị Chính (End-to-End Flow)
`[Đầu vào]` -> `[Kiểm soát/Biến đổi]` -> `[Xử lý lõi]` -> `[Đầu ra trọn gói]`
```

---

## 3. `02-CONTRACT.md` (TỐI ĐA 80 DÒNG — Hợp đồng giá trị & Chống rác)
```markdown
# HỢP ĐỒNG GIÁ TRỊ & KHÓA PHẠM VI

## 1. Bài toán & Hành trình Trọn gói A -> Z
- **Đối tượng & Nỗi đau thực:** [Ai dùng, giải quyết dứt điểm việc gì]
- **Tính tự chủ trọn gói:** [Đầu ra dùng được ngay thế nào, tránh phụ thuộc công cụ ngoài ra sao]

## 2. Khóa Phạm Vi Đợt Này
- **SỐNG CÒN (Must-Have / Mục tiêu phẫu thuật):** [3-5 hạng mục đo kiểm được]
- **KEO NỐI TRẢI NGHIỆM:** [Khởi chạy thuận tiện, dữ liệu/ví dụ thử ngay, phản hồi tiến trình & báo lỗi rõ hướng xử lý]
- **CẤM LÀM / CẮT BỎ (Anti-Slop / De-bloat):** [Những thứ làm màu, ngờ nghệt, rườm rà bị cấm hoặc phải gỡ bỏ]
```

---

## 4. `03-VERIFY.md` (TỐI ĐA 80 DÒNG — Sổ thực nghiệm, Số đo & Lỗi)
```markdown
# SỔ KIỂM CHỨNG THỰC NGHIỆM & SỐ ĐO

## 1. Vấn đề đang mở (P0 -> P1 -> P2)
- `[P0]` [Mô tả + vị trí `file:dòng` + hướng giải quyết]

## 2. Năm Cổng Nghiệm thu (`master-verify-and-ship`)
- [ ] **Cổng 1 (Toolkit Audit + Kiểm tra tĩnh + Phòng sạch `cleanroom`)**
- [ ] **Cổng 2 (Luồng thật E2E 100% - Không mock luồng chính)**
- [ ] **Cổng 3 (Phép thử Phá hoại & Biến thiên môi trường theo `04-DOMAIN-RULES.md`)**
- [ ] **Cổng 4 (ATTT đặc thù đề tài & So khớp Trôi đặc tả `02-CONTRACT.md`)**
- [ ] **Cổng 5 (Red-Team Độc lập / Khách hàng khó tính nghiệm thu)**

## 3. Số đo Trước -> Sau (Khi Tối ưu/Thu gọn) & Quyết định Kỹ thuật
- `[Số đo]` [Trước: ... -> Sau: ...]
- `[YYYY-MM-DD]` [Quyết định 1 dòng + lý do chọn]
```

---

## 5. `04-DOMAIN-RULES.md` (TỐI ĐA 60 DÒNG — Bộ Luật Đặc Thù Do AI Tự Sinh Cho Đề Tài Này)
```markdown
# BỘ QUY TẮC ĐẶC THÙ CỦA ĐỀ TÀI (AI Tự Suy Luận & Thích Nghi)

*(Sinh ra từ 6 Trục Gợi Mở Socratic khi chạm vào đề tài cụ thể; tự bổ sung khi phát hiện ràng buộc mới)*

1. **Biến thiên môi trường & Tương thích đích:** [3-4 quy tắc cụ thể cho nền tảng/phần cứng/HĐH của đề tài này]
2. **Mô hình đổ vỡ & Phòng thủ kỹ thuật:** [Những bẫy vật lý/logic nguy hiểm nhất của riêng lĩnh vực này & cách khoá]
3. **Ranh giới ATTT & Toàn vẹn dữ liệu:** [Tài sản nhạy cảm nhất + cơ chế bảo vệ bắt buộc trong dự án này]
4. **Chuẩn Công thái học / UX đặc thù:** [Tiêu chuẩn giao tiếp/hiển thị phù hợp đúng tệp người dùng của đề tài]
5. **Phép thử Phản chứng (Falsification Tests):** [Kịch bản nghịch đảo nào bắt buộc phải thử để chứng minh sản phẩm không hỏng ngầm]
```
