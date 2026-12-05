# Highlight Translate v2: thiết kế

## Mục đích
Người làm IT ở Việt Nam đọc và viết tiếng Anh công việc: bôi đen để hiểu nghĩa, gõ câu để có cách viết đúng ngữ điệu, nghe và chép câu tiếng Anh.

## Phạm vi
Có: khung bôi đen (trực tiếp / theo ngữ cảnh), cửa sổ viết câu (Chat / Polite), IPA, đọc và chép tiếng Anh.
Có thêm: nút xoá nhanh câu cũ, lịch sử trong phiên.
Không: lịch sử lưu lâu dài, phím tắt, tài khoản, đồng bộ, ngôn ngữ ngoài Anh–Việt, tắt theo từng trang, thu âm.

## Ràng buộc
- Chrome MV3, JavaScript thuần, không build, không thư viện (như code hiện tại).
- Miễn phí: Google Dịch cho trực tiếp, Gemini (key người dùng tự nhập) cho ngữ cảnh và viết câu.

## Cách tiếp cận
1. **(Chọn)** Mở rộng code hiện tại; service worker gọi mọi API; popup và content script chỉ hiển thị. Ít code mới, popup đóng không mất kết quả.
2. Popup tự gọi Gemini: đơn giản hơn nhưng đóng popup là mất request đang chạy.
3. Viết lại bằng React/Vite: giao diện dễ tổ chức hơn, thêm bước build không cần thiết.

Người dùng đã chọn: đưa toàn bộ kết quả review vào, và **bôi đen là dịch ngay**.

## Giao diện (theo bản vẽ v4 đã xem)

### Màu và chữ
| Vai trò | Sáng | Tối |
|---|---|---|
| Brand (nền nút, track) | #85CED1 | #85CED1 |
| Chữ trên brand | #0B3B3D | #0B3B3D |
| Chữ/icon nhấn | #1D5F62 | #85CED1 |
| Chữ phụ, mờ, placeholder | #6B6A64 | #A8A79F |
| Cam (Polite) | #C2410C trên #FFF7ED | #FB923C trên rgba(251,146,60,.12) |
| Viền ô nhập | #3A8C90 1px | #3A8C90 1px |
| Viền thẻ | #C9E9EA 1px | rgba(133,206,209,.28) |

- Sáng/tối theo `prefers-color-scheme`.
- Font: Plus Jakarta Sans đóng gói trong extension (không tải từ web); IPA dùng Charis SIL đóng gói, 14px.
- Câu tiếng Anh 16px; chữ nhỏ nhất 12px.
- `:focus-visible`: outline 2px màu nhấn, offset 2px. Nút 36px.

### Khung bôi đen (320px)
- Dòng chính là bản dịch, to nhất. Nguồn tiếng Anh + IPA + loa + chép ở trên.
- Bôi đen tiếng Việt: nguồn ở trên (chữ phụ), bản tiếng Anh là dòng chính kèm IPA, loa, chép.
- Trực tiếp: loại từ và vài từ đồng nghĩa nếu có. Ngữ cảnh: một câu giải thích.
- Cuối khung: công tắc "✨ Theo ngữ cảnh" (mặc định tắt, nhớ lựa chọn) và nút cài đặt. Công tắc bật: viền #1D5F62 1.5px, núm #0B3B3D; tắt: viền và núm #6F6E68; `role="switch"`.
- Gạt công tắc thì dịch lại ngay đoạn đang chọn.
- Có bóng đổ để tách khỏi trang.
- Đoạn dài: phần nguồn kẹp 2 dòng kèm "Xem thêm"; hàng công tắc ghim ở đáy; chỉ phần giữa cuộn.
- Đang tải: skeleton trong khung, công tắc vẫn dùng được. Trực tiếp mất mạng hoặc bị giới hạn: thông báo kèm nút "Thử lại".

### Cửa sổ viết câu (rộng 560px, cao tối đa 600px, cuộn được)
- Tiêu đề, nút tốc độ đọc 1x/0.75x (icon loa cạnh số, tooltip "Tốc độ đọc"), cài đặt.
- Nút xoá (icon, `aria-label="Xoá, viết câu mới"`) ở góc ô nhập (chừa padding phải để chữ không chui dưới nút), hiện khi có chữ hoặc kết quả: xoá ô nhập, nháp và kết quả đang hiển thị, đưa focus về ô nhập. Không xoá lịch sử. Sau khi xoá hiện "Đã xoá · Hoàn tác" trong 5 giây; hoàn tác khôi phục cả câu và kết quả.
- Ô nhập tự giãn tối đa khoảng 5 dòng rồi cuộn; bộ đếm /500; không có nhãn chữ hiển thị (có `aria-label`), placeholder "Gõ tiếng Việt, tiếng Anh hoặc trộn cả hai…". Quá 500: bộ đếm đỏ kèm chữ "Quá dài" và khoá "Viết lại", không cắt âm thầm.
- Nút "Viết lại" (không có phím tắt).
- Có kết quả thì cuộn tới thẻ đầu tiên.
- Hai thẻ xếp chồng: "Chat · Slack/Teams · A1" và "Polite · Email/Formal · A2/B1": câu Anh, IPA, nghĩa Việt, loa, chép.

- Mục "Lịch sử" ở dưới cùng, thu gọn được, mới nhất ở trên.

### Lịch sử
- Gồm cả bản dịch khi bôi đen và câu đã viết lại.
- Lưu trong `chrome.storage.session` (mất khi đóng trình duyệt hoặc tải lại extension), do service worker ghi, tối đa **30 câu viết lại và 30 bản dịch bôi đen, giới hạn riêng**. Trùng khi cùng loại và cùng nguồn (trực tiếp và ngữ cảnh của cùng đoạn là một mục, giữ kết quả mới nhất); mục trùng được đưa lên đầu.
- Mỗi mục: loại, thời gian, nguồn, kết quả. Hiện câu tiếng Anh và nghĩa Việt, có loa và chép tiếng Anh. Mỗi mục cắt tối đa 2 dòng; mục viết câu hiện câu Chat. Mục viết câu có chevron và hover: bấm thì đưa câu nguồn và hai thẻ kết quả lên đầu popup. Nếu ô nhập đang có câu chưa viết lại, câu đó bị thay và hiện "Hoàn tác" trong 5 giây. Loa và chép của mục không kích hoạt mở lại.
- Có nút "Xoá lịch sử", cũng có "Đã xoá · Hoàn tác" trong 5 giây. Đóng popup thì hết quyền hoàn tác. Trạng thái trống: "Chưa có gì trong phiên này".
- Chỉ ghi kết quả thành công; chuỗi bị bộ lọc bí mật chặn thì không bao giờ vào lịch sử.

### Quy tắc chung cho loa và chép
Chỉ có icon (kèm `aria-label`), **luôn dùng tiếng Anh**. Chép xong icon thành ✓ 1,5 giây và vùng `role="status"` đọc "Đã sao chép".

## Hành vi

### Bộ lọc trước khi gửi (chung cho khung bôi đen và cửa sổ viết câu)
- Nằm trong service worker, chạy trước **mọi** lần gọi API bên ngoài (Google, Gemini, từ điển).
- Chuỗi giống bí mật: URL, email, chuỗi liền ≥20 ký tự trộn chữ và số, JWT, key có tiền tố quen thuộc (`sk-`, `ghp_`, `AIza`).
- Đoạn bôi đen hoặc câu nhập chứa chuỗi đó thì không gửi và hiện "Không gửi: đoạn này giống mật khẩu, key hoặc địa chỉ riêng". Đoạn ngữ cảnh xung quanh thì che chuỗi đó rồi mới gửi.
- Đoạn bôi đen tối đa 1000 ký tự; vượt quá thì hiện "Đoạn quá dài (tối đa 1000 ký tự)". Ngữ cảnh tối đa 600 ký tự mỗi bên.
- Bộ lọc không nhận ra tên khách hàng hay nội dung nội bộ; thông báo quyền riêng tư phải nói rõ điều này.

### Khung bôi đen
- Không tự dịch khi chọn trong `input`, `textarea`, `contenteditable`.
- Áp dụng bộ lọc chung (mục "Bộ lọc trước khi gửi").
- Lần đầu bật ngữ cảnh: hiện thông báo có hai nút "Đồng ý" và "Huỷ"; **chưa gửi gì** cho Gemini trước khi bấm "Đồng ý". "Huỷ" thì công tắc về tắt. Nội dung: đoạn bôi đen và tối đa 600 ký tự mỗi bên được gửi cho Gemini, gói miễn phí có thể dùng dữ liệu để cải thiện sản phẩm, đừng bật trên trang chứa dữ liệu nội bộ. Khi ngữ cảnh đang bật, công tắc luôn hiện trong khung và dòng nguồn ghi "đã gửi đoạn xung quanh cho Gemini".
- Vị trí: đo sau mỗi lần render, kẹp trong viewport, lật lên trên nếu thiếu chỗ; `width:min(320px,100vw - 16px)`, `max-height:min(420px,80vh)`, cuộn được. Rect bằng 0 thì bỏ qua.
- Mỗi request có `requestId` tăng dần; kết quả cũ bị bỏ.
- Mouse bắt đầu trong khung thì không kích hoạt dịch mới; chặn lan sự kiện từ khung ra trang.
- Esc đóng khung. Khung không tự cướp focus; không có phím tắt mở khung. Đóng khung thì dừng đọc.
- `role="dialog"` có `aria-label`.

### Cửa sổ viết câu
- Lưu nháp vào `chrome.storage.session` khi gõ.
- Service worker gọi Gemini và ghi `{input, status, result, error, requestId, startedAt}`; popup vẽ từ storage + `onChanged`. `loading` quá 30 giây coi là lỗi.
- Đang chạy thì khoá nút. Cùng câu thì lấy từ cache.
- Sửa câu sau khi có kết quả thì làm mờ kết quả (đã cũ).
- Đang tải: skeleton (tắt animation khi `prefers-reduced-motion`).

### Trạng thái lỗi (hiện tại chỗ, giữ nguyên câu đã nhập)
| Tình huống | Hiển thị |
|---|---|
| Chưa có key | "Nhập key Gemini" + nút mở cài đặt (content script nhờ service worker mở) |
| Key sai (400 API_KEY_INVALID, 403) | "Key không hợp lệ" + mở cài đặt |
| 429 | "Hết lượt miễn phí, thử lại sau" (kèm giây nếu API trả về) |
| Mất mạng / lỗi khác | thông báo + nút thử lại |

Khung bôi đen ở chế độ ngữ cảnh lỗi thì rơi về Google Dịch và ghi rõ lý do. Trang cài đặt thêm nút "Kiểm tra key".

### IPA
- Trực tiếp: chỉ từ đơn, lấy từ `api.dictionaryapi.dev` (đã thử với "deploy"; cần thêm host permission). Không có thì ẩn dòng IPA.
- Ngữ cảnh và viết câu: Gemini trả IPA (có thể sai, chấp nhận).
- `dt=rm` của Google không trả phiên âm tiếng Anh trong lần thử, không dùng.

### Đọc
`speechSynthesis`, giọng `en-*` (ưu tiên giọng cài trên máy), chờ `voiceschanged`, `cancel()` trước khi đọc, chia câu dài theo câu. Tốc độ lưu trong storage, dùng chung hai nơi. Không có giọng tiếng Anh thì vô hiệu nút kèm giải thích.

## Gemini
Một request viết câu trả JSON `{chat:{en,ipa,vi}, polite:{en,ipa,vi}}`. Request ngữ cảnh trả `{english, ipa, translation, note}` (`english` là phía tiếng Anh dù nguồn là Anh hay Việt). Nội dung trang và câu người dùng được đặt trong thẻ và không được coi là chỉ dẫn.

## Kiểm tra
- `node test.js`: parse kết quả, lọc chuỗi bí mật và giới hạn độ dài, giới hạn và khử trùng lịch sử theo loại, kẹp vị trí, phân loại lỗi.
- Thử tay trong Chrome với key thật: hai chế độ, tiếng Việt, mép màn hình, đóng popup giữa chừng, sáng/tối.

## Để người xây dựng quyết
Tách file, tên hàm, icon SVG, TTL cache.

## Chưa kiểm chứng
Tên model `gemini-3.5-flash-lite` đã chạy được với key của người dùng (ảnh chụp ngày 2026-12-05). Hạn mức và điều khoản dữ liệu của gói miễn phí chưa xác minh.

## Phương án nhỏ hơn (nếu muốn)
Bỏ font đóng gói: giảm file và code, đổi lại IPA hiển thị theo font máy.
