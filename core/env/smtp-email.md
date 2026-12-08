# Platform Pack: Transactional SMTP Email & Anti-Spam (`core/env/smtp-email.md`)
*(Trần cứng: <= 40 dòng. Chỉ nạp khi dự án có gửi email OTP/2FA/thông báo qua SMTP)*

- **[ENV:smtp-rfc5322]** Mọi email gửi ra bắt buộc có đủ header `Date` (`formatdate`), `Message-ID` (`make_msgid` theo domain gửi), `Reply-To`, `Header(..., "utf-8")` và cặp `multipart/alternative` gồm **cả `text/plain` lẫn `text/html` UTF-8** để tránh bị Gmail/SpamAssassin gắn cờ `HTML_ONLY` hoặc vỡ tiếng Việt.
- **[ENV:smtp-transports]** Hỗ trợ đủ 3 chế độ kết nối: cổng `465` (`SMTP_SSL`), cổng `587` (`STARTTLS`), và relay cục bộ không TLS (`SMTP_USE_TLS=false` cho Mailpit/MailHog/test server). Đọc cấu hình động từ `settings` thay vì đóng băng trong `__init__`.
- **[ENV:smtp-otp-security]** Chỉ trả `development_otp` trong API khi chạy dev **và** SMTP chưa cấu hình; khi SMTP thật đang bật, tuyệt đối ẩn `development_otp` (`None`), đồng thời hiển thị cờ `smtp_configured` sống trong trang Cài đặt.
- **[ENV:smtp-wire-test]** Kiểm thử gửi/nhận email bằng TCP SMTP server RFC 5321 thật trên `127.0.0.1:0` (xác minh `AUTH`, giải mã UTF-8 MIME, và tách biệt rõ công tắc thông báo với OTP bảo mật).
