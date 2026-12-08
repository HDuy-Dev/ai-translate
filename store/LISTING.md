# Chrome Web Store — hồ sơ đăng

Mọi thứ cần dán vào [Developer Dashboard](https://chrome.google.com/webstore/devconsole). Phần tiếng Anh là để dán thẳng.

## Tệp

| Mục trên Store | Tệp |
|---|---|
| Package | `dist/ai-translate-<version>.zip` (chạy `./pack.sh`) |
| Store icon 128×128 | `icons/icon128.png` |
| Screenshots 1280×800 (tối đa 5) | Thứ tự gợi ý: `shot-1-select`, `shot-5-langs`, `shot-2-rewrite`, `shot-3-sync`, `shot-4-free` |
| Small promo tile 440×280 | `store/tile-small.png` |
| Marquee 1400×560 | `store/tile-marquee.png` |
| Promo video (link YouTube) | `store/promo.mp4` → tải lên YouTube (Unlisted cũng được), dán link |

Dựng lại ảnh + video: `cd promo && npm run render` (sửa nội dung trong `promo/src/scenes/`, xem trước bằng `npx remotion studio`).

## Store listing

**Name:** AI Translate

**Summary (≤132 ký tự):**
Translate and rewrite between 16 languages. Select text to see its meaning in context; write naturally, casual or polite.

**Category:** Tools · **Language:** English

**Description:**

```
Reading in another language and stuck on a phrase? Writing a message and not sure it sounds right? AI Translate helps with both, in 16 languages and in any direction, right where you are.

SELECT TO TRANSLATE
• Select any word, phrase or sentence on any page and a small card shows the translation, into any of 16 languages.
• Turn on "In context" and AI explains what it means in this sentence, not just the dictionary meaning.
• IPA pronunciation and read-aloud for words and phrases, at the speed you choose.
• Copy with one click. Pick your languages right in the card.

REWRITE
• Write in any of the 16 languages, the target language or a mix of both, and rewrite into any other.
• Get two versions: a casual one for chat (Slack, Teams) and a polite one for email.
• Each version comes with its meaning in your language, so you know exactly what you're sending.

YOUR HISTORY, IN YOUR GOOGLE DRIVE (optional)
• Connect Google and your rewrites and settings are saved to a Google Sheets file in your own Drive.
• Same history and settings on every computer you use.
• Delete entries from the popup and they are removed from the Sheet too.

FREE AND PRIVATE
• Quick translation works instantly, no key needed.
• For AI features, add a free Gemini key (Google AI Studio) and/or a free Groq key. If one is busy or out of quota, the other is used automatically.
• No servers of our own, no tracking, no ads. Your text only goes to the translation/AI service doing the work.

16 languages: English, Tiếng Việt, 日本語, 한국어, 中文 (简体/繁體), ไทย, Bahasa Indonesia, हिन्दी, Français, Deutsch, Español, Português, Italiano, Русский, العربية.
```

## Privacy practices (tab "Privacy")

**Single purpose:**
Translate text the user selects on web pages and rewrite sentences the user types into another language.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's language choices, API keys, reading speed and recent history on the device. |
| `identity` | Optional "Sign in with Google" so the user can save history and settings to a Google Sheets file in their own Drive. |
| `alarms` | Retries saving history to the user's Google Sheet every minute when the network or sign-in was unavailable. |
| Host `translate.googleapis.com`, `clients5.google.com` | Translates the text the user selects. |
| Host `generativelanguage.googleapis.com`, `api.groq.com` | Calls Gemini or Groq with the user's own API key for in-context translation and rewriting. |
| Host `api.dictionaryapi.dev` | Gets the IPA pronunciation of a selected English word. |
| Host `sheets.googleapis.com`, `www.googleapis.com/drive/*`, `www.googleapis.com/oauth2/*` | Reads and writes the history Sheet the extension created in the user's Drive, and shows which account is connected. |
| Content script on all sites | The translation card must appear on whatever page the user is reading when they select text. It does nothing until the user selects text. |
| Remote code | No. All code is in the package. |

**Data usage — tick:**
- Personally identifiable information: **Yes** (email address of the connected Google account, only to show which account is connected).
- Authentication information: **Yes** (the user's own Gemini/Groq API keys and Google token, stored locally and in the user's own Sheet).
- Website content: **Yes** (text the user selects and up to 600 characters around it, sent to the translation/AI service).
- Everything else: No.
- Tick all three certifications (not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** host `docs/privacy.md` publicly (GitHub Pages, Gist, Notion…) and paste the link. Fill in the contact line first.

## Việc phải làm trước khi bấm Submit

1. **OAuth đổi ID.** Store cấp ID extension mới (zip đã bỏ `key`). Sau lần upload đầu:
   - Google Cloud → Clients → client hiện tại → thêm redirect URI `https://<ID-mới>.chromiumapp.org/`.
   - Muốn bản chạy local cùng ID với Store: Dashboard → Package → *View public key*, dán vào `key` trong `manifest.json`.
2. **Google Auth Platform → Audience → Publish app** (đang ở chế độ Test users thì người lạ không đăng nhập được).
   `drive.file` và `email` là scope không nhạy cảm nên không cần thẩm định bảo mật, nhưng Google sẽ hỏi
   trang chủ + link privacy policy + domain đã xác minh nếu bạn đưa logo lên màn hình đồng ý.
3. **Icon:** đã thay bằng icon tự vẽ (`promo/src/AppIcon.tsx`), không cần ghi nguồn.
4. `manifest.json`: `action.default_title` đang là "Rewrite"; tăng `version` mỗi lần upload.
5. Video không có nhạc: thêm nhạc nền có giấy phép trong YouTube Studio (Audio Library miễn phí) khi tải lên.
6. Phí đăng ký developer 5 USD (một lần) nếu tài khoản chưa đăng ký.
