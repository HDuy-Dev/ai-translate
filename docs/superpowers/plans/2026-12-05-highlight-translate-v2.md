# Highlight Translate v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khung bôi đen mới (trực tiếp / ngữ cảnh), cửa sổ viết câu Chat/Polite, đọc/chép tiếng Anh, lịch sử trong phiên.

**Architecture:** Service worker gọi mọi API, lọc bí mật và ghi storage. Content script và popup chỉ hiển thị. Logic thuần nằm trong `lib.js` để test bằng node.

**Tech Stack:** Chrome MV3, JavaScript thuần, không build, không thư viện.

**Spec:** `docs/superpowers/specs/2026-12-05-highlight-translate-v2-design.md` (phần giao diện, màu, câu chữ lấy từ đây)

## Global Constraints
- Màu, cỡ chữ, câu thông báo: đúng theo bảng và câu chữ trong spec.
- Brand `#85CED1`, chữ trên brand `#0B3B3D`. Chữ nhỏ nhất 12px, nút 36px.
- Không phím tắt (trừ Esc đóng khung). Loa và chép chỉ icon, chỉ tiếng Anh.
- Bôi đen ≤1000 ký tự; ngữ cảnh ≤600 mỗi bên; câu viết lại ≤500; lịch sử 30 + 30; hoàn tác 5 giây.
- Model `gemini-3.5-flash-lite`. Key chỉ trong `storage.local`, chỉ service worker và trang cài đặt đọc.
- Mọi chữ từ API hoặc trang web đưa vào DOM bằng `textContent`.

## Review Focus
- Bấm "Viết lại" rồi đóng popup, service worker bị tắt: mở lại phải thấy kết quả hoặc nút thử lại, không quay mãi.
- Đoạn bôi đen chứa token giữa câu bình thường: không request nào được gửi (kể cả Google và từ điển).
- Gemini trả JSON thiếu trường: báo lỗi, không hiện "undefined", không ghi lịch sử.
- Tải lại extension khi tab cũ còn mở: khung báo "Tải lại trang" thay vì lỗi thô.
- Bôi đen sát đáy/mép phải màn hình: khung nằm trọn trong viewport.

## File
| File | Việc |
|---|---|
| `lib.js` (mới) | hàm thuần: lọc, lịch sử, vị trí, lỗi |
| `background.js` | gọi API, message, storage |
| `ui.js` (mới) | đọc, chép, icon SVG, dùng chung content và popup |
| `tokens.css` (mới) | biến màu, nút, thẻ; popup `<link>`, content nạp vào shadow root |
| `content.js` | khung bôi đen |
| `popup.html` / `popup.js` (mới) | viết câu, lịch sử |
| `options.html` / `options.js` | key, "Kiểm tra key" |
| `fonts/` (mới) | Plus Jakarta Sans, Charis SIL (woff2) và giấy phép OFL |
| `test.js` | test node |

Thư mục chưa phải git repo. Bước 0: `git init` và commit bản hiện tại để có thể quay lại; mỗi task kết thúc bằng một commit.

---

### Task 1: `lib.js`

**Files:** Create `lib.js`; Modify `test.js`

**Interfaces — Produces:** (gắn vào `globalThis`, và `module.exports` khi có)
- `hasSecret(text: string): boolean`
- `maskSecrets(text: string): string` (thay bằng `[ẩn]`)
- `checkText(text: string, max: number): null | 'secret' | 'long' | 'empty'`
- `addHistory(list: Item[], item: Item): Item[]` với `Item = {type:'rewrite'|'select', source:string, result:object, time:number}`
- `placeBox(rect:{left,top,bottom}, box:{w,h}, view:{w,h}): {left:number, top:number}` (toạ độ viewport, lề 8, cách đoạn chọn 6)
- `errorKind(status?: number, message?: string): 'nokey'|'badkey'|'quota'|'other'` (`message==='NO_KEY'` là `nokey`)

- [ ] **Step 1: Viết test**
```js
const L = require('./lib.js');
for (const s of ['https://a.com/x', 'a@b.com', 'key sk-abc123', 'ghp_abcdef', 'AIzaSyXYZ',
  'abc123def456ghi789jk0', 'eyJhbGciOiJI.eyJzdWIiOiIx.SflKxwRJSM']) assert.ok(L.hasSecret(s), s);
for (const s of ['deploy the fix tonight', 'internationalization', 'phiên bản 2.0', 'task-force']) assert.ok(!L.hasSecret(s), s);
assert.strictEqual(L.maskSecrets('mail a@b.com now'), 'mail [ẩn] now');
assert.strictEqual(L.checkText('x'.repeat(1001), 1000), 'long');
assert.strictEqual(L.checkText('  ', 500), 'empty');
const it = (type, source, time) => ({ type, source, result: {}, time });
let h = [];
for (let i = 0; i < 31; i++) h = L.addHistory(h, it('select', 's' + i, i));
h = L.addHistory(h, it('rewrite', 'r', 99));
assert.strictEqual(h.filter(x => x.type === 'select').length, 30);
assert.strictEqual(h.filter(x => x.type === 'rewrite').length, 1);
h = L.addHistory(h, it('select', 's5', 100));
assert.strictEqual(h[0].source, 's5');
assert.strictEqual(h.filter(x => x.source === 's5').length, 1);
assert.deepStrictEqual(L.placeBox({ left: 900, top: 700, bottom: 720 }, { w: 320, h: 200 }, { w: 1000, h: 750 }), { left: 672, top: 494 });
assert.strictEqual(L.errorKind(429), 'quota');
assert.strictEqual(L.errorKind(400, 'API key not valid'), 'badkey');
assert.strictEqual(L.errorKind(403), 'badkey');
assert.strictEqual(L.errorKind(undefined, 'NO_KEY'), 'nokey');
assert.strictEqual(L.errorKind(500), 'other');
```
- [ ] **Step 2:** `node test.js` → FAIL `Cannot find module './lib.js'`
- [ ] **Step 3:** Cài đặt 6 hàm. "Chuỗi ≥20" = không khoảng trắng, có cả chữ và số.
- [ ] **Step 4:** `node test.js` → PASS
- [ ] **Step 5:** Commit `feat: shared filter, history and placement helpers`

### Task 2: Service worker

**Files:** Modify `background.js`, `manifest.json`, `test.js`

**Interfaces — Consumes:** Task 1. **Produces:** message `chrome.runtime.sendMessage`:
- `{type:'translate', text, context, title, mode:'direct'|'context'}` → `{english, ipa, translation, note, dict:[{pos,terms}], sourceIsVi:boolean, source:string, fallback?:string}` hoặc `{blocked:'secret'|'long'}` hoặc `{error:{kind,message}}`
- `{type:'rewrite', input}` → `{ok:true}` ngay; tiến trình ghi vào `storage.session.rewrite = {input, status:'loading'|'done'|'error', result:{chat:{en,ipa,vi}, polite:{en,ipa,vi}}, error:{kind,message}, requestId, startedAt}`
- `{type:'openOptions'}`, `{type:'checkKey', key}` → `{ok:true}` hoặc `{error:{kind,message}}`
- `storage.session.history: Item[]` (chỉ service worker thêm; popup được xoá/khôi phục)
- `storage.local`: `apiKey`, `mode`, `consent`, `rate`

Export thêm: `parseGemini(d, required: string[]): object` (thiếu trường thì throw; trường lồng viết dạng `'chat.en'`), `parseIpa(d): string`.

- [ ] **Step 1: Test**
```js
const wrap = o => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
assert.throws(() => B.parseGemini(wrap({ chat: { en: 'a' } }), ['chat.en', 'polite.en']), /polite\.en/);
assert.strictEqual(B.parseGemini(wrap({ english: 'x' }), ['english']).english, 'x');
assert.strictEqual(B.parseIpa([{ phonetic: '/dɪˈplɔɪ/' }]), '/dɪˈplɔɪ/');
assert.strictEqual(B.parseIpa([{ phonetics: [{}, { text: '/a/' }] }]), '/a/');
assert.strictEqual(B.parseIpa({ title: 'No Definitions Found' }), '');
```
Sửa các assert cũ của `parseGemini`/`buildPrompt` theo chữ ký mới.
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Cài đặt:
  - `checkText` chạy trước mọi fetch; `maskSecrets` cho `context` và `title`.
  - IPA trực tiếp: `https://api.dictionaryapi.dev/api/v2/entries/en/<word>`, chỉ khi phía tiếng Anh là một từ; lỗi thì `''`.
  - Ngữ cảnh lỗi → kết quả Google kèm `fallback`. Thiếu `consent` → không gọi Gemini.
  - Rewrite: `requestId` tăng dần, kết quả cũ bị bỏ; cùng `input` đã xong thì lấy cache. Prompt đặt dữ liệu người dùng trong thẻ, ghi rõ không coi là chỉ dẫn; Chat trình độ A1, Polite A2/B1.
  - Lịch sử chỉ ghi khi thành công, ghi tuần tự để không mất mục.
  - Manifest: version `2.0`, thêm host `https://api.dictionaryapi.dev/*`.
- [ ] **Step 4:** `node test.js` → PASS
- [ ] **Step 5:** Commit `feat: translate and rewrite messages with history`

### Task 3: Giao diện chung và khung bôi đen

**Files:** Create `ui.js`, `tokens.css`, `fonts/`; Modify `content.js`, `manifest.json`

**Interfaces — Consumes:** `placeBox`, message `translate`/`openOptions`. **Produces:**
- `speak(text: string): Promise<boolean>` (false khi không có giọng `en-*`), `stopSpeaking()`, `splitSentences(text): string[]`
- `speakButton(getText: ()=>string, label: string): HTMLButtonElement`, `copyButton(getText, label): HTMLButtonElement`, `icon(name): SVGElement`
- class CSS: `.ib`, `.ib.p`, `.btn`, `.btn.m`, `.sw`, `.sk`, `.card`, `.ipa`, `.pill`

- [ ] **Step 0: Xin người dùng cho phép tải font** (nêu tên file, nguồn, dung lượng). Không đồng ý thì bỏ `fonts/`, dùng font máy.
- [ ] **Step 1: Test** `assert.deepStrictEqual(require('./ui.js').splitSentences('Hi. Are you ok? Yes'), ['Hi.', 'Are you ok?', 'Yes']);`
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Viết `ui.js` (giọng ưu tiên `localService`, chờ `voiceschanged`, `cancel()` trước khi đọc, `rate` từ storage) và `tokens.css` (sáng/tối, reduced-motion, focus-visible).
- [ ] **Step 4:** Viết lại `content.js` đúng mục "Khung bôi đen" của spec: các trạng thái (tải, kết quả, bị chặn, lỗi + thử lại, đồng ý, "Tải lại trang"), công tắc, bỏ qua ô nhập, `requestId`, `placeBox` sau mỗi render, chặn lan sự kiện, Esc. Manifest nạp `lib.js, ui.js, content.js`; `web_accessible_resources` cho `tokens.css` và `fonts/*`.
- [ ] **Step 5:** `node test.js && node --check content.js && node --check ui.js` → PASS. Thử trong Chrome: từ đơn, đoạn dài, tiếng Việt, góc dưới phải, ô nhập, chuỗi có token (tab Network của service worker trống).
- [ ] **Step 6:** Commit `feat: new selection bubble`

### Task 4: Popup viết câu và lịch sử

**Files:** Create `popup.html`, `popup.js`; Modify `manifest.json` (`action.default_popup`), `lib.js`, `test.js`

**Interfaces — Consumes:** message `rewrite`, `storage.session.rewrite|history`, `ui.js`. **Produces:** `isStale(state, now): boolean` trong `lib.js`.

- [ ] **Step 1: Test**
```js
assert.ok(L.isStale({ status: 'loading', startedAt: 0 }, 30001));
assert.ok(!L.isStale({ status: 'loading', startedAt: 0 }, 29000));
assert.ok(!L.isStale({ status: 'done', startedAt: 0 }, 99999));
```
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Cài `isStale`, popup rộng 560px theo mục "Cửa sổ viết câu", "Lịch sử", "Trạng thái lỗi": nháp trong `storage.session`, vẽ từ `onChanged`, xoá/hoàn tác, mở lại mục lịch sử, tốc độ đọc.
- [ ] **Step 4:** `node test.js && node --check popup.js` → PASS. Thử: đóng popup khi đang tải, dán 600 ký tự, xoá rồi hoàn tác, thiếu key.
- [ ] **Step 5:** Commit `feat: rewrite popup with session history`

### Task 5: Cài đặt và kiểm tra tổng

**Files:** Modify `options.html`, `options.js`

- [ ] **Step 1:** Nút "Kiểm tra key" gửi `checkKey`, hiện kết quả theo `errorKind` trong vùng `role="status"`; dùng `tokens.css`.
- [ ] **Step 2:** `node test.js` → PASS
- [ ] **Step 3:** Người dùng thử với key thật theo mục "Kiểm tra" của spec và "Review Focus" ở trên; sáng và tối.
- [ ] **Step 4:** Commit `feat: key check on options page`
