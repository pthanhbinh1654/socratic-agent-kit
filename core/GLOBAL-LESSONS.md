# SỔ KINH NGHIỆM & NGUYÊN LÝ LIÊN DỰ ÁN (GLOBAL LESSONS)
*(Trần cứng: <= 60 dòng. Chỉ lưu các quy luật đã kiểm chứng thực tế. Gắn nhãn `[UNIVERSAL]` cho nguyên lý chung hoặc `[ENV:<Nền_tảng>]` để chỉ kích hoạt khi đụng đúng nền tảng đó)*

> **Cơ chế tiến hoá:** Các quy tắc riêng của từng đề tài lưu tại `.ai-memory/04-DOMAIN-RULES.md` của dự án đó. Chỉ những bài học mang tính phổ quát lặp lại qua nhiều dự án mới được chắt lọc 1 dòng đưa vào đây.

## 1. Nguyên Lý Kỹ Thuật & Tư Duy Agent Phổ Quát (`[UNIVERSAL]`)
- **[UNI-01]** Trước khi đọc chi tiết mã nguồn của một dự án chưa có bản đồ, luôn chạy công cụ trích xuất bộ xương (`agent-toolkit.ps1 skeleton`) để định vị đúng file cần mở, tránh đốt hàng chục ngàn token đọc tràn lan.
- **[UNI-02]** Khi chạy lệnh terminal có nguy cơ trả về log dài (install, build, test, git log/diff, tìm kiếm), luôn giới hạn hoặc lọc đầu ra (chỉ lấy dòng lỗi/tóm tắt) để không làm ô nhiễm cửa sổ ngữ cảnh của phiên làm việc.
- **[UNI-03]** Không bao giờ để cùng một luồng suy nghĩ vừa tạo ra sản phẩm vừa tự xác nhận "Hoàn hảo"; kiểm chứng bắt buộc dựa trên thực thi thật và phép thử nghịch đảo (cố tình đưa đầu vào sai/khắc nghiệt xem hệ thống có chặn đúng không).
- **[UNI-04]** Mọi tuyên bố "đã tối ưu" hay "đã thu gọn" đều vô giá trị nếu không ghi kèm số đo thực tế `Trước -> Sau` trên cùng điều kiện; nếu thay đổi làm tăng độ phức tạp mà không cải thiện số đo rõ rệt thì phải hoàn tác.
- **[UNI-05]** Khi gọi tiến trình hệ thống, truy vấn dữ liệu hoặc thao tác đường dẫn từ đầu vào bên ngoài, luôn tách biệt tuyệt đối dữ liệu khỏi câu lệnh (parameterized / argument array) và khoá phạm vi đường dẫn chuẩn hoá.
- **[UNI-06]** Khi quét tìm thông tin nhạy cảm trong mã nguồn hoặc lịch sử phiên bản, công cụ quét chỉ được phép xuất `vị_trí + loại_rủi_ro`, tuyệt đối không in giá trị nhạy cảm ra màn hình/log hội thoại.
- **[UNI-07]** Nếu 3 lần thử liên tiếp trên cùng một lỗi không thành công (hoặc sửa A làm hỏng B), phải ngắt mạch ngay, lùi về trạng thái sạch và phân tích lại giả thuyết gốc thay vì thử-sai mù quáng.

## 2. Ghi Chú Đặc Thù Nền Tảng (`[ENV:...]` — Chỉ áp dụng khi làm trên nền tảng tương ứng)
- **[ENV:Win-PS51]** Windows PowerShell 5.1 không có `&&`/`||`, đọc `.ps1` thiếu BOM theo bảng mã ANSI (dễ vỡ chuỗi Unicode), nuốt dấu `` ` `` trong `@"..."@`, và ném `NativeCommandError` khi dùng `2>$null` với `$ErrorActionPreference="Stop"` -> Dùng `@'...'@`, ASCII/UTF8-BOM, `-LiteralPath` và hạ tạm `ErrorActionPreference` quanh lệnh `.exe`.
- **[ENV:Windows-FS]** Hệ thống file Windows giữ khoá file (`file lock`) rất chặt và đường dẫn thực tế thường có tiếng Việt + khoảng trắng + ký tự `& ( )` -> Luôn giải phóng stream/process trong `finally` và kiểm thử trên đường dẫn khắc nghiệt.
