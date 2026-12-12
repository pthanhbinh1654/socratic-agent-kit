# Platform Pack: Windows PowerShell 5.1 & Windows Filesystem (`core/env/win-ps51.md`)
*(Trần cứng: <= 40 dòng. Chỉ nạp khi dự án dùng PowerShell 5.1+ hoặc chạy native trên Windows)*

- **[ENV:ps51-shell]** Không có `&&`/`||` (dùng `;` và kiểm `$LASTEXITCODE`/`$?`); không giả định công cụ POSIX (`head`, `grep`, `rm -rf`). Khi gọi `.exe` với `2>$null` dưới `$ErrorActionPreference = "Stop"`, hạ tạm về `"Continue"` quanh lệnh để tránh `NativeCommandError`.
- **[ENV:ps51-bom]** PS 5.1 đọc file `.ps1` chứa Unicode/tiếng Việt theo ANSI nếu thiếu UTF-8 BOM, nhưng ghi đè BOM kép (`0xFEFF` ×2) sẽ phá `[SuppressMessageAttribute]` đầu file -> Luôn `TrimStart([char]0xFEFF)` trước khi ghi đúng 1 UTF-8 BOM.
- **[ENV:ps51-strings]** Double-quoted here-string `@"..."@` nuốt dấu `` ` `` và nội suy `$var`/`${...}` -> Khi nhúng JS/HTML/regex có `$`, dùng single-quoted `@'...'@` kết hợp `.Replace('__TOKEN__', $val)`.
- **[ENV:ps51-json-arr]** `ConvertTo-Json` tự bung mảng 0 hoặc 1 phần tử thành object đơn / `{}` -> Mọi tầng tiêu thụ (JS/CLI) phải bọc chuẩn hoá mảng (`asArr()`).
- **[ENV:ps51-nullable]** Binding giá trị `[DateTime]` (hoặc value type) vào tham số `[Nullable[T]]` sẽ tự unbox khiến `$param.Value` thành `$null` -> Luôn kiểm `$null -ne $param` rồi ép kiểu `([DateTime]$param)`.
- **[ENV:ps51-hashtable-sort]** `Sort-Object Count` trên `$hashtable.Values` sắp theo số lượng key của từng Hashtable (luôn bằng nhau) chứ không phải property `Count` -> Dùng scriptblock `@{ Expression = { [int]$_.Count } }`.
- **[ENV:windows-fs]** Windows giữ khoá file (`file lock`) chặt và đường dẫn thực tế có dấu tiếng Việt + khoảng trắng + `& ( )` -> Luôn dùng `-LiteralPath`, giải phóng stream/process trong `finally`, và chạy `cleanroom` trên đường dẫn Unicode khắc nghiệt.
- **[ENV:windows-docker-bind-lock]** Trên Windows, kiểm tra các tệp đang bị Docker container bind-mount trước khi `git checkout` sang nhánh thiếu tệp đó — tránh NTFS giữ trạng thái `DELETE_PENDING` (`Access is denied`) làm kẹt `git merge` hoặc khiến container mất tệp khi khởi động lại.
- **[ENV:windows-port-zombie]** Windows `SO_REUSEADDR` cho phép tiến trình cũ (nhất là Python/Node nền) âm thầm giữ cổng cục bộ khiến server mới khởi chạy nhưng request vẫn rơi vào bản code cũ -> trước khi restart/test, luôn kiểm và dọn đúng PID đang nghe qua `Get-NetTCPConnection -LocalPort <port> -State Listen`.
