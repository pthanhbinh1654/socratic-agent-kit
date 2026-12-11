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

## Ma Trận Chọn Công Cụ Kiểm Thử Đa Tầng *(Agentic Browser Testing — Cho Dự Án Web/UI)*

Chọn **1 hoặc phối hợp nhiều công cụ** theo đúng bước kiểm thử để vừa nhanh vừa không lọt lỗi (với dự án CLI/Backend thuần, bỏ qua cột trình duyệt và giữ Unit/API + Toolkit):

| Bước / Cổng kiểm thử | Tổ hợp công cụ khuyến nghị | Mục tiêu & Ranh giới sử dụng |
| :--- | :--- | :--- |
| **Đang code / sửa nhanh** | **Unit + API Test** (`Vitest`/`Pytest`) | Chạy 1–3 giây, khóa logic & hợp đồng API trước khi mở trình duyệt. |
| **Sau mỗi lần sửa UI/UX** | **Browser Subagent** (`/browser`) | Mở web thật soi bằng mắt: bố cục, chữ thừa, trùng toast/inline, đổi ngôn ngữ, nút bấm bị lệch/khuất. |
| **Cổng 1 (Tĩnh & Phòng sạch)** | **`socratic_ops` / `engine/cli.mjs`** (`audit`, `cleanroom`) + **`run_checks`** | Quét rò secret, kiểm tra tĩnh 0 cảnh báo, chạy song song lint/test và thử chạy trên thư mục trắng tinh. |
| **Cổng 2 (Real E2E)** | **Playwright E2E** + **Browser Subagent** | **Playwright** khóa luồng sống còn trên Chrome thật (2FA, tệp nặng > 50 MB, tải tệp thủ công, CI); **Browser Subagent** bổ sung kiểm chứng trải nghiệm trực quan thật. |
| **Cổng 3 (Phản chứng & Bug sâu)** | **Playwright E2E** *(dữ liệu biên)* + **Chrome DevTools MCP** *(khi cần)* | **Playwright** thử tệp quá cỡ/hỏng/offline `file://`; chỉ bật **Chrome DevTools MCP** (`chrome://inspect/#remote-debugging`) khi săn bug sâu về Network/CORS/Cookie/401, rò rỉ RAM (Heap), tốc độ (LCP) hoặc Accessibility. |
| **Cổng 4 (ATTT & Spec-Drift)** | **API/Contract Test** + **Browser Subagent** | Thử phá ranh giới phân quyền, rate-limit `429`, thu hồi session, path traversal; soi UI đảm bảo không lộ mã lỗi IT hay thông tin nhạy cảm. |
| **Cổng 5 (Red-Team Độc lập)** | **Research Subagent** *(code)* + **Multi-Pass Browser Subagent** *(UI đệ quy)* | Quét mã nguồn/bảo mật song song **Recursive Multi-Pass Browser Audit** (lập bản đồ 100% route từ code, chia vòng theo vai trò, bấm đệ quy từng tab/modal/nút ở chế độ Audit-Only) để lôi ra trọn bộ lỗi P0/P1/P2. |

---

## CỔNG 1: Kiểm Toán Công Cụ Nội Tại + Phân Tích Tĩnh + Phòng Sạch (`Cleanroom`)

1. **Quét kỷ luật & điểm mù bằng Toolkit nội tại:**
   - Gọi `socratic_ops(action: "audit", projectDir: "<WORKDIR>")` hoặc `node "<MASTER_ROOT>/engine/cli.mjs" audit --project "<WORKDIR>"` *(fallback Windows: `agent-toolkit.ps1 -Action audit`)*.
   - Xử lý sạch mọi cảnh báo `[FAIL]` (vượt trần dòng bộ nhớ, thiếu ẩn Git, lộ thông tin nhạy cảm) và rà soát nghiêm túc các điểm `[WARN]` (khối bắt lỗi rỗng nuốt lỗi, file phình quá lớn, đường dẫn đóng cứng, lệnh gọi không an toàn, vết `TODO/MOCK` bỏ quên).
2. **Kiểm tra tĩnh bản địa:** Chạy song song trình biên dịch / type-checker / linter sẵn có bằng `run_checks` (hoặc trực tiếp) đạt 0 lỗi (cấm tắt cảnh báo hàng loạt để làm đẹp kết quả).
3. **Thử nghiệm Phòng Sạch Cô Lập (`Clean-Room Cold Start`):**
   - Dùng `socratic_ops(action: "cleanroom", projectDir: "<WORKDIR>", testCommand: "<lệnh>")` hoặc `node "<MASTER_ROOT>/engine/cli.mjs" cleanroom --project "<WORKDIR>" --test-command "<lệnh>"` *(fallback: `agent-toolkit.ps1 -Action cleanroom`)* để kiểm chứng sản phẩm chạy tốt trên thư mục sạch có đường dẫn khắc nghiệt, hoàn toàn không dựa dẫm vào cấu hình cá nhân hay cache cũ trên máy dev.

---

## CỔNG 2: Thực Thi Luồng Thật Đầu-Cuối (Real E2E — Không Mock Luồng Chính)

Chạy sản phẩm thật từ điểm chạm đầu tiên của người dùng tới kết quả đầu ra cuối cùng cho mọi mục tiêu `SỐNG CÒN` trong `.ai-memory/02-CONTRACT.md`. Kiểm tra trực tiếp kết quả sinh ra có trọn vẹn, đúng định dạng và dùng được ngay hay không.
- *Với ứng dụng Web/UI:* Phối hợp **Playwright E2E** (khóa hồi quy, luồng đăng nhập/tệp thật/tệp > 50 MB) cùng **Browser Subagent** (xác nhận trực quan trên trình duyệt sống: không trùng thông báo, đổi ngôn ngữ đồng bộ, không tự tải ngoài ý muốn).

---

## CỔNG 3: Phép Thử Phản Chứng & Biến Thiên Theo `04-DOMAIN-RULES.md`

Mở `.ai-memory/04-DOMAIN-RULES.md` và thực thi bằng thật các **Phép thử Phản chứng (Falsification Tests)** cùng các kịch bản khắc nghiệt của riêng đề tài đó:
- Đưa vào dữ liệu biên, dữ liệu rỗng, dữ liệu hỏng/bị sửa đổi hoặc ký tự dị biệt xem hệ thống có phát hiện và từ chối an toàn không (chặn ngay tại thời điểm chọn/nhập).
- Kiểm chứng đủ **Ma trận Nghiệp vụ 4 chiều (`[UNI:business-4d-matrix]`)**: *(1) Luồng đúng + `F5` reload*, *(2) Dữ liệu biên / bấm đúp / vòng lặp*, *(3) Chéo quyền giữa các vai trò*, *(4) Đảo chiều trạng thái & thao tác đồng thời*; mọi lỗi phát hiện phải đóng thành regression test vĩnh viễn.
- Mô phỏng điều kiện môi trường bất lợi đã nhận diện của đề tài (xung đột tài nguyên/cổng, thiếu file cấu hình, thao tác lặp nhanh/hủy giữa chừng, giải phóng sạch tài nguyên không rò rỉ tiến trình hay khoá cứng file).
- *Khi gặp lỗi khó trên trình duyệt (Network/CORS/Cookie/401, rò rỉ bộ nhớ, tải trang chậm LCP, lỗi A11y):* Kích hoạt **Chrome DevTools MCP** để đo đạc bằng dữ liệu thật thay vì đoán mò.

---

## CỔNG 4: Rà Soát ATTT Đặc Thù & Đối Chiếu Trôi Đặc Tả (`Spec-Drift`)

1. **So khớp Hợp đồng (`02-CONTRACT.md`):** Có mục tiêu cốt lõi hay keo nối trải nghiệm nào chưa đạt không? Có chi tiết thừa/rác nào trong danh sách `CẤM LÀM / CẮT BỎ` vô tình lọt vào không?
2. **Kiểm chứng ATTT:** Thử nghiệm phá vỡ các ranh giới tin cậy đã xác lập trong `04-DOMAIN-RULES.md`; đảm bảo 0% thông tin bí mật hay chi tiết nội bộ nhạy cảm bị rò rỉ ra giao diện, log hoặc lịch sử phiên bản.

---

## CỔNG 5: Nghiệm Thu Độc Lập Chống Thiên Kiến (Zero-Trust Red-Team)

Xoá bỏ tâm lý *"tự viết tự khen"*:
- **Khi nền tảng hỗ trợ Subagent (như Antigravity IDE / App / `agy` CLI, Claude Code):**
  - **BẮT BUỘC khởi chạy Reviewer chỉ đọc độc lập** (`EnableWriteTools=false` hoặc ngữ cảnh mới sạch tinh; ưu tiên dùng **model khác họ** cho vùng rủi ro **Tiền / Dữ liệu / Phân quyền**) đóng vai *Khách hàng khó tính & Kiểm toán viên Red-Team* (với dự án Web/UI, chạy song song Research Reviewer soi mã nguồn/diff + Browser Subagent bấm phá trên giao diện sống).
  - **Định dạng Báo cáo Reviewer Sắc gọn:** Chỉ báo lỗi thật (**Bug, Rủi ro bảo mật, Mất dữ liệu, Vỡ UI** — bỏ qua nitpick style). Mỗi phát hiện đúng 1 dòng: **`[file:dòng] — Lý do hỏng — Fix 1 dòng`**, kết thúc dứt khoát bằng **`VERDICT: PASS | FAIL`**. Giới hạn **tối đa 2 vòng sửa–duyệt** giữa Builder và Reviewer trước khi báo Chủ dự án.
- **Khi nền tảng không có Subagent:** Chuyển sang tư duy **Đảo Ngược Giả Định (Zero-Trust Inversion)**, tự vạch ra và kiểm tra ít nhất 3 điểm yếu dễ khiến khách hàng phàn nàn nhất.

### Giao Thức Quét Đệ Quy Đa Vòng Cho Web/UI (`Recursive Multi-Pass Browser Audit`)
Áp dụng bắt buộc tại **Cổng 5** (hoặc khi Chủ dự án yêu cầu *test từng trang từng nút / test đệ quy*):
1. **Lập bản đồ 100% route từ mã nguồn trước khi mở trình duyệt:** Đọc tệp định tuyến (`router.*`, `routes/`, `pages/`, `app/`) để trích đủ toàn bộ route — bao gồm cả **route ẩn, route nhập URL trực tiếp và trang auth phụ** (cấm chỉ bấm mò các link hiện trên menu).
2. **Chia Multi-Pass Browser Subagent theo vai trò & Giữ sạch KV-Cache:** Khi ứng dụng có nhiều trang/nhóm quyền (`>= 8` route), **không dồn vào 1 lượt browser duy nhất** (dễ tràn ngữ cảnh và test lướt). Khởi chạy tuần tự các **Browser Subagent độc lập** theo phân vùng — vd *Pass 1: Public + User/Role thường* → thu báo cáo → *Pass 2: Admin + toàn bộ route trực tiếp/ẩn*. Đặc biệt trong phiên chính `>150k` token hoặc khi quét nhiều ảnh, giữ việc soi screenshot bên trong **Browser Subagent** và chỉ trả về **báo cáo thuần text** để không phá prompt cache.
3. **Duyệt đệ quy cây tương tác ở chế độ `Audit-Only` (Cấm dừng sửa code giữa chừng):** Trên từng route, bấm thực tế lần lượt `mọi tab → mọi modal/drawer → mọi dropdown/toggle đổi loại → form rỗng/sai/hợp lệ → nút hành động`; đối chiếu song song bộ bẫy trong `core/env/web-ui.md` (z-index `iframe`/toast che menu/modal, `<select>` rớt dòng, mất state khi đổi loại, vỡ font Unicode/PDF, 404/lộ email auth, Console/Network error).
4. **Tổng hợp bảng lỗi trước khi sửa & Vòng lặp theo đợt:** Chờ hoàn tất đủ các Pass rồi xuất bảng tổng hợp toàn bộ lỗi thật theo mức **`P0` → `P1` → `P2`** kèm route và bước tái hiện thực tế; chia nhóm sửa từng đợt và **chạy test đệ quy lại ngay sau mỗi đợt**. Khi Chủ dự án cần báo nhiều lỗi thực địa trong pha UAT, dựng tạm bộ chụp & khoanh đỏ cục bộ ngoài repo (`[UNI:in-web-visual-capture]`) và gỡ sạch ở bước `cleanroom`.

### Vòng Lặp Khắc Phục & Khung Báo Cáo Chuẩn (<= 20 dòng)
- Còn lỗi thực tế hoặc điểm gây ức chế UX -> ghi vào `03-VERIFY.md`, sửa tận gốc (tuân thủ **Cầu dao 3-Strike**) và kiểm chứng lại cổng tương ứng.
- Khi cả 5 Cổng đều vượt qua bằng chứng thật: cập nhật `00-STATE.md` & `03-VERIFY.md`, báo cáo gọn cho Chủ dự án gồm: **(1) Bằng chứng vượt 5 Cổng (+ Số đo Trước -> Sau nếu có)**, **(2) Các điểm Red-Team đã bắt & xử lý sạch**, **(3) Các commit đã tạo & Điểm cần Chủ dự án quyết định tiếp**.
