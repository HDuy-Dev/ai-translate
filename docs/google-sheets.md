# Lưu lịch sử vào Google Sheets (mỗi người một Sheet trong Drive của họ)

Người dùng: **Cài đặt → Kết nối Google → chọn tài khoản → Cho phép**.
Extension tạo Sheet "AI Translate – Lịch sử" trong Drive của họ và thêm một hàng cho mỗi mục lịch sử mới.
Quyền: `drive.file` (chỉ thấy file extension tự tạo) và `email` (để hiện tài khoản đã kết nối).

Đăng nhập dùng `chrome.identity.launchWebAuthFlow`, nên chạy được trên Chrome, Brave, Edge, Arc…

## Cài đặt một lần (người phát triển)

1. `manifest.json` có `key` nên ID extension cố định: `njoecjgpcpnoikaokklkkpkdclhlfanj`.
2. Google Cloud, cùng một project:
   - Bật **Google Sheets API** và **Google Drive API** (Drive API để tìm lại file cũ khi kết nối lại).
   - **Google Auth Platform → Data Access**: thêm scope `.../auth/drive.file` và `email`.
   - **Audience**: thêm Test users (hoặc Publish app để mở cho mọi người).
   - **Clients → Create client → Web application**,
     *Authorized redirect URIs*: `https://njoecjgpcpnoikaokklkkpkdclhlfanj.chromiumapp.org/`
3. Dán Client ID vào `CLIENT_ID` trong `background.js`.

## Ghi chú
- Token sống ~1 giờ, extension tự gia hạn không cần mở cửa sổ. Nếu gia hạn không được (đã đăng xuất Google…),
  các hàng chờ trong hàng đợi và trang Cài đặt hiện nút **Đăng nhập lại**; giữ tối đa 500 hàng.
  Hàng chờ được tự gửi lại mỗi phút (`chrome.alarms`), và giao diện ghi rõ lý do (mất mạng hay cần đăng nhập).
- File bị xoá hẳn: lần gửi kế tiếp tự tìm/tạo file mới rồi ghi tiếp.
- Đăng nhập lại bằng tài khoản Google khác bị từ chối; muốn đổi tài khoản thì ngắt kết nối trước.
- Kết nối: tìm file extension đã tạo (theo thẻ `appProperties.aiTranslate = history2`), không có mới tạo file
  **AI Translate – History** kèm hàng tiêu đề. File định dạng cũ (thẻ `history`, cột tiếng Việt) không được dùng nữa.
- Ngắt kết nối: chỉ quên token trên máy, không thu hồi quyền (để lần sau còn tìm thấy file). Muốn gỡ quyền hẳn:
  myaccount.google.com → Bảo mật → Ứng dụng bên thứ ba.
- Hai chiều: khi kết nối và khi mở popup (tối đa 1 lần/phút), các hàng trong Sheet được kéo về lịch sử popup,
  kể cả từ máy khác.
- Xoá: nút thùng rác ở từng mục, hoặc **Chọn** → tick nhiều mục / **Chọn tất cả** → **Xoá**; luôn hỏi xác nhận ngay tại chỗ bấm (trong mục, hoặc trên thanh chọn).
  Mục bị xoá khỏi phiên, khỏi hàng chờ và khỏi Sheet (mọi hàng trùng). Không xoá được trên Sheet (mất mạng…) thì
  không xoá gì, để mục không quay lại ở lần kéo sau.
- Popup chỉ hiện 10 mục gần nhất; nút **Xem tất cả lịch sử** mở chính popup trong một tab (`popup.html?full`):
  vẫn viết câu được, còn lịch sử là toàn bộ Sheet + phiên hiện tại, 20 mục mỗi trang.
- Cột tab `History` (tên luôn bằng tiếng Anh, mỗi mục một hàng):
  Time, Type (`select`/`rewrite`), Source, Source language, Target language, Result, Result meaning, Polite result, Polite meaning.
  Ngôn ngữ là mã (`vi`, `en`, `zh-CN`…). Chỉ mục viết câu được lưu; hàng `select` chỉ còn từ bản cũ (bôi đen từng được lưu),
  Source language là ngôn ngữ chọn hoặc tự nhận diện, Result là bản dịch.
  Mục viết câu: Source language là "Write in", Result/Polite result là câu viết lại, cột Meaning là nghĩa bằng ngôn ngữ nhập.
- File Sheet là database của extension: tab `History` (lịch sử, như trên) và tab `Settings`
  (cột `Key | Value | Updated at`, mỗi cài đặt một hàng): `apiKey`, `translateFrom`, `translateTo`, `writeFrom`, `writeTo`, `mode`, `rate`.
  - Đồng bộ khi kết nối, khi mở popup và ngay khi đổi một cài đặt; lỗi mạng thì thử lại mỗi phút (`settingsDirty`).
  - Mỗi key: lần sửa sau thắng (`settingsTime` trên máy, `Updated at` trên Sheet). Giá trị chưa từng sửa trên máy
    nhường cho giá trị trên Sheet, nên máy mới đăng nhập là nhận đủ cài đặt. Xoá một cài đặt ghi `''` lên Sheet.
  - API key nằm dạng chữ thường trong Sheet (người dùng đã chọn vậy): đừng chia sẻ file.
  - File tạo trước khi có tab `Settings` được thêm tab này (và đổi tên tab đầu thành `History`) ở lần đồng bộ đầu.
