# SỔ KINH NGHIỆM & NGUYÊN LÝ LIÊN DỰ ÁN (GLOBAL LESSONS)
*(Trần cứng: <= 60 dòng; chạm 50 dòng kích hoạt Nén & Thanh lọc. Dùng mã ngữ nghĩa `[UNI:<slug>]` + mức kiểm chứng `(x1-P0)` / `(x2+)` để merge đa dự án không đụng số)*

> **Phân tầng 3 cấp:** Luật riêng dự án -> `.ai-memory/04-DOMAIN-RULES.md` | Bẫy đặc thù nền tảng -> `core/env/<stack>.md` (chỉ nạp khi đụng đúng stack) | Nguyên lý phổ quát -> file này.

## Nguyên Lý Kỹ Thuật & Tư Duy Agent Phổ Quát (`[UNI:<slug>]`)
- **[UNI:skeleton-first]** *(x2+)* Trước khi đọc chi tiết mã nguồn chưa có bản đồ, luôn chạy `agent-toolkit.ps1 skeleton` để định vị đúng file cần mở, tránh đốt hàng chục ngàn token đọc tràn lan.
- **[UNI:trim-shell-log]** *(x2+)* Khi chạy lệnh terminal có nguy cơ trả về log dài (install, build, test, git log/diff, tìm kiếm), luôn giới hạn/lọc đầu ra (chỉ lấy dòng lỗi/tóm tắt) để không làm ô nhiễm ngữ cảnh.
- **[UNI:adversarial-verify]** *(x2+)* Không để cùng 1 luồng suy nghĩ vừa viết vừa tự chấm "Hoàn hảo"; kiểm chứng bắt buộc dựa trên thực thi thật, phép thử phản chứng (đầu vào sai/khắc nghiệt) và phản biện độc lập.
- **[UNI:measure-before-after]** *(x2+)* Mọi tuyên bố "đã tối ưu / thu gọn" phải kèm số đo thực tế `Trước -> Sau` trên cùng điều kiện; nếu tăng độ phức tạp mà không cải thiện số đo rõ rệt thì hoàn tác.
- **[UNI:safe-exec-path]** *(x2+)* Khi gọi tiến trình hệ thống, truy vấn dữ liệu hoặc đường dẫn từ đầu vào ngoài, luôn tách biệt tuyệt đối dữ liệu khỏi câu lệnh (parameterized/argument array) và khoá phạm vi đường dẫn chuẩn hoá.
- **[UNI:zero-leak-scan]** *(x2+)* Khi quét thông tin nhạy cảm trong mã nguồn/git, chỉ xuất `vị_trí + loại_rủi_ro`, tuyệt đối không in giá trị secret/key ra màn hình hay log hội thoại.
- **[UNI:three-strike-breaker]** *(x2+)* Sửa cùng 1 lỗi 3 lần liên tiếp không thành (hoặc sửa A hỏng B) -> ngắt mạch ngay, lùi về mốc sạch và phân tích lại giả thuyết gốc thay vì thử-sai mù quáng.
- **[UNI:single-source-ux]** *(x2+)* Mọi hạn mức hệ thống (ưu tiên đo động theo môi trường thật) và thông điệp lỗi tập trung 1 nguồn chung, dùng ngôn ngữ người dùng cuối (cấm lộ mã lỗi IT), đồng bộ ngôn ngữ và chỉ hiện 1 kênh (không bắn trùng toast + inline).
- **[UNI:edge-validate-consent]** *(x2+)* Validate dữ liệu biên (tệp quá cỡ, sai định dạng, khoảng thời gian ngược) ngay khi người dùng chọn; không tự tải tệp hay thực thi hành động ngoài ý muốn — luôn chờ người dùng chủ động bấm nút.
- **[UNI:ui-state-lifecycle]** *(x1-P0)* Giữ toàn vẹn state UI khi submit (không unmount form giữa chừng) và không để callback/hàm dịch kích gọi lại API làm mất dữ liệu đang mở.
- **[UNI:visual-browser-qa]** *(x2+)* Test DOM/API xanh (`0` console error) vẫn bỏ lọt lỗi UX/ngữ nghĩa — phối hợp đúng tầng: Unit/API → Playwright E2E (luồng sống còn/CI) → **Browser Subagent** (lập bản đồ 100% route từ code, chia Multi-Pass theo vai trò, duyệt đệ quy từng tab/modal/nút ở chế độ **Audit-Only trước khi Fix**) → Chrome DevTools MCP (chỉ khi debug sâu Network/Cookie/RAM/LCP).
- **[UNI:honest-calm-workflow]** *(x1-P0)* Không bao giờ kết luận "An toàn / 100%" khi thiếu nguồn dữ liệu quan trọng (phải báo rõ điểm mù & độ phủ thật); ưu tiên giao diện tĩnh lặng theo quy trình tuyến tính `1→2→3` + thu gọn chi tiết chuyên sâu (progressive disclosure) thay vì bảng điều khiển màu mè.
- **[UNI:test-env-isolation]** *(x1-P0)* Mọi test runner (`conftest.py`, Playwright config) phải chủ động xóa/vô hiệu hóa biến môi trường gây tác dụng phụ ngoài (SMTP, SMS, cloud keys) để `.env` thật trên máy dev không bao giờ vô tình gửi mail/gọi dịch vụ thật khi chạy test.
- **[UNI:wired-settings-contracts]** *(x1-P0)* Mọi công tắc cài đặt/thông báo hay nhánh chuyển hướng xác thực (vd đăng nhập tài khoản chưa xác thực) phải được kiểm chứng xuyên suốt tới hành động thật — một công tắc chỉ lưu DB `200 OK` mà không có consumer gọi phía sau là hợp đồng gãy.

## Gói Nền Tảng Nạp Theo Nhu Cầu (`core/env/`)
- `core/env/win-ps51.md` — Bẫy Windows PowerShell 5.1 & hệ thống file Windows.
- `core/env/web-ui.md` — Bẫy bố cục bảng/flex responsive, dark mode & kiểm chứng trình duyệt.
- `core/env/smtp-email.md` — Chuẩn gửi email SMTP RFC 5322 chống spam, UTF-8 & kiểm thử TCP thật.
