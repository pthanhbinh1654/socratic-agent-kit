# Platform Pack: Web UI, Responsive CSS & Browser QA (`core/env/web-ui.md`)
*(Trần cứng: <= 40 dòng. Chỉ nạp khi dự án có giao diện Web/HTML/CSS/JS)*

- **[ENV:css-table-crush]** Cấm đặt `overflow-wrap: anywhere` lên khung cha (`.card`/`.panel`) bọc bảng — trong auto-layout trình duyệt sẽ ép các cột ngắn (`Badge`, `ID`, `Trạng thái`) xuống còn 1 ký tự/dòng để nhường chỗ cho cột đường dẫn dài. Thay vào đó: `white-space: nowrap` cho `th`/pill/số, `<colgroup>` + `table-layout: fixed` cho bảng nhiều cột, và chỉ đặt `overflow-wrap: anywhere` lên ô `<code>` dài.
- **[ENV:css-flex-overflow]** Mọi flex/grid bọc bảng cuộn ngang (`.app-shell`, `.main`, `.card`, `.table-wrap`) phải có `width: 100%; max-width: 100%; min-width: 0` để bảng rộng không đẩy tràn toàn trang ở màn hình `1024px`/`768px`.
- **[ENV:css-dark-native]** Khi thiết kế nền tối, đặt `color-scheme: dark;` trên `:root` để thanh cuộn, dropdown và icon lịch (`datetime-local`) hòa hợp tự nhiên thay vì nền/icon sáng chói.
- **[ENV:ui-form-lifecycle]** Route guard / spinner toàn trang chỉ chặn pha khởi tạo; không unmount trang form lúc đang submit (làm mất state 2FA/OTP); memoize callback/i18n tránh kích gọi lại API xoá dữ liệu đang nhập.
- **[ENV:browser-multi-vp]** Mọi thay đổi bố cục/bảng bắt buộc chụp ảnh thật và soi trực quan ở đủ 3 khung (`1440px`, `1024px`, `768px`) kèm kiểm tra `0` lỗi Console/Network.
- **[ENV:ui-overlay-zindex]** Modal/dropdown/menu không được bị `iframe` (PDF/embed) hay toast thông báo che khuất; thống nhất thang `z-index` và đặt vị trí toast né thanh hành động góc trên.
- **[ENV:ui-control-wrap]** Thẻ `<select>`, nút có icon/mũi tên và nhãn ngắn không được rớt dòng gãy mũi tên; kiểm soát `white-space: nowrap` và `min-width`/padding ở cả desktop lẫn màn hẹp.
- **[ENV:ui-switch-state]** Chuyển tab, đổi loại thao tác hoặc dropdown cấu hình không được làm mất ngầm state đã nhập/chọn; bắt buộc kiểm chứng chuyển đổi qua-lại nhiều vòng.
- **[ENV:ui-utf8-export-auth]** Kiểm chứng hiển thị dấu tiếng Việt/Unicode trên tệp xuất (PDF/CSV/Canvas — nhúng font Unicode chuẩn); mọi route auth/phụ (đổi/quên mật khẩu, link từ email) phải tồn tại thật (không 404) và không lộ sự tồn tại tài khoản/email qua thông báo lỗi.
