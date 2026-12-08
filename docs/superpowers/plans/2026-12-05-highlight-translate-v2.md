# Highlight Translate v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New highlight bubble (direct / contextual), Chat/Polite rewrite window, English listening/copying, in-session history.

**Architecture:** The service worker calls every API, filters secrets and writes storage. The content script and popup only display. Pure logic lives in `lib.js` so it can be tested with node.

**Tech Stack:** Chrome MV3, plain JavaScript, no build, no libraries.

**Spec:** `docs/superpowers/specs/2026-12-05-highlight-translate-v2-design.md` (UI, colors and wording come from there)

## Global Constraints
- Colors, font sizes, notice messages: exactly as in the spec's tables and wording.
- Brand `#85CED1`, text on brand `#0B3B3D`. Smallest text 12px, buttons 36px.
- No keyboard shortcuts (except Esc to close the bubble). Speaker and copy are icon only, English only.
- Highlight ≤1000 characters; context ≤600 per side; rewritten sentence ≤500; history 30 + 30; undo 5 seconds.
- Model `gemini-3.5-flash-lite`. The key lives only in `storage.local`, read only by the service worker and the settings page.
- All text from the API or the web page goes into the DOM via `textContent`.

## Review Focus
- Click "Viết lại" (Rewrite), then close the popup and the service worker is shut down: reopening must show the result or a retry button, never spin forever.
- A selection containing a token in the middle of a normal sentence: no request is sent (including Google and the dictionary).
- Gemini returns JSON with a missing field: report an error, do not show "undefined", do not write history.
- Reload the extension while an old tab is still open: the bubble says "Tải lại trang" (Reload the page) instead of a raw error.
- Selection near the bottom/right screen edge: the bubble sits fully inside the viewport.

## Files
| File | Job |
|---|---|
| `lib.js` (new) | pure functions: filter, history, placement, errors |
| `background.js` | API calls, messages, storage |
| `ui.js` (new) | speech, copy, SVG icons, shared by content and popup |
| `tokens.css` (new) | color variables, buttons, cards; popup uses `<link>`, content loads it into the shadow root |
| `content.js` | highlight bubble |
| `popup.html` / `popup.js` (new) | rewrite, history |
| `options.html` / `options.js` | key, "Kiểm tra key" (Check key) |
| `fonts/` (new) | Plus Jakarta Sans, Charis SIL (woff2) and the OFL license |
| `test.js` | node tests |

The folder is not a git repo yet. Step 0: `git init` and commit the current version so it can be rolled back; each task ends with a commit.

---

### Task 1: `lib.js`

**Files:** Create `lib.js`; Modify `test.js`

**Interfaces — Produces:** (attached to `globalThis`, and `module.exports` when present)
- `hasSecret(text: string): boolean`
- `maskSecrets(text: string): string` (replaces with `[ẩn]`)
- `checkText(text: string, max: number): null | 'secret' | 'long' | 'empty'`
- `addHistory(list: Item[], item: Item): Item[]` with `Item = {type:'rewrite'|'select', source:string, result:object, time:number}`
- `placeBox(rect:{left,top,bottom}, box:{w,h}, view:{w,h}): {left:number, top:number}` (viewport coordinates, margin 8, 6 from the selection)
- `errorKind(status?: number, message?: string): 'nokey'|'badkey'|'quota'|'other'` (`message==='NO_KEY'` is `nokey`)

- [ ] **Step 1: Write the test**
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
- [ ] **Step 3:** Implement the 6 functions. "String ≥20" = no whitespace, contains both letters and digits.
- [ ] **Step 4:** `node test.js` → PASS
- [ ] **Step 5:** Commit `feat: shared filter, history and placement helpers`

### Task 2: Service worker

**Files:** Modify `background.js`, `manifest.json`, `test.js`

**Interfaces — Consumes:** Task 1. **Produces:** `chrome.runtime.sendMessage` messages:
- `{type:'translate', text, context, title, mode:'direct'|'context'}` → `{english, ipa, translation, note, dict:[{pos,terms}], sourceIsVi:boolean, source:string, fallback?:string}` or `{blocked:'secret'|'long'}` or `{error:{kind,message}}`
- `{type:'rewrite', input}` → `{ok:true}` immediately; progress is written to `storage.session.rewrite = {input, status:'loading'|'done'|'error', result:{chat:{en,ipa,vi}, polite:{en,ipa,vi}}, error:{kind,message}, requestId, startedAt}`
- `{type:'openOptions'}`, `{type:'checkKey', key}` → `{ok:true}` or `{error:{kind,message}}`
- `storage.session.history: Item[]` (only the service worker adds; the popup may clear/restore)
- `storage.local`: `apiKey`, `mode`, `consent`, `rate`

Also export: `parseGemini(d, required: string[]): object` (throws on a missing field; nested fields written as `'chat.en'`), `parseIpa(d): string`.

- [ ] **Step 1: Test**
```js
const wrap = o => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
assert.throws(() => B.parseGemini(wrap({ chat: { en: 'a' } }), ['chat.en', 'polite.en']), /polite\.en/);
assert.strictEqual(B.parseGemini(wrap({ english: 'x' }), ['english']).english, 'x');
assert.strictEqual(B.parseIpa([{ phonetic: '/dɪˈplɔɪ/' }]), '/dɪˈplɔɪ/');
assert.strictEqual(B.parseIpa([{ phonetics: [{}, { text: '/a/' }] }]), '/a/');
assert.strictEqual(B.parseIpa({ title: 'No Definitions Found' }), '');
```
Update the old `parseGemini`/`buildPrompt` asserts to the new signature.
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Implement:
  - `checkText` runs before every fetch; `maskSecrets` for `context` and `title`.
  - Direct IPA: `https://api.dictionaryapi.dev/api/v2/entries/en/<word>`, only when the English side is a single word; on error `''`.
  - Context error → Google result with `fallback`. Missing `consent` → do not call Gemini.
  - Rewrite: incrementing `requestId`, stale results dropped; the same finished `input` comes from cache. The prompt wraps user data in tags and states it is not to be treated as instructions; Chat level A1, Polite A2/B1.
  - History is written only on success, written sequentially so no entry is lost.
  - Manifest: version `2.0`, add host `https://api.dictionaryapi.dev/*`.
- [ ] **Step 4:** `node test.js` → PASS
- [ ] **Step 5:** Commit `feat: translate and rewrite messages with history`

### Task 3: Shared UI and highlight bubble

**Files:** Create `ui.js`, `tokens.css`, `fonts/`; Modify `content.js`, `manifest.json`

**Interfaces — Consumes:** `placeBox`, messages `translate`/`openOptions`. **Produces:**
- `speak(text: string): Promise<boolean>` (false when there is no `en-*` voice), `stopSpeaking()`, `splitSentences(text): string[]`
- `speakButton(getText: ()=>string, label: string): HTMLButtonElement`, `copyButton(getText, label): HTMLButtonElement`, `icon(name): SVGElement`
- CSS classes: `.ib`, `.ib.p`, `.btn`, `.btn.m`, `.sw`, `.sk`, `.card`, `.ipa`, `.pill`

- [ ] **Step 0: Ask the user for permission to download fonts** (state file names, source, size). If they decline, drop `fonts/` and use system fonts.
- [ ] **Step 1: Test** `assert.deepStrictEqual(require('./ui.js').splitSentences('Hi. Are you ok? Yes'), ['Hi.', 'Are you ok?', 'Yes']);`
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Write `ui.js` (prefer `localService` voices, wait for `voiceschanged`, `cancel()` before speaking, `rate` from storage) and `tokens.css` (light/dark, reduced-motion, focus-visible).
- [ ] **Step 4:** Rewrite `content.js` exactly per the spec's "Highlight bubble" section: the states (loading, result, blocked, error + retry, consent, "Tải lại trang" (Reload the page)), the switch, ignoring input fields, `requestId`, `placeBox` after every render, stopping event propagation, Esc. The manifest loads `lib.js, ui.js, content.js`; `web_accessible_resources` for `tokens.css` and `fonts/*`.
- [ ] **Step 5:** `node test.js && node --check content.js && node --check ui.js` → PASS. Try in Chrome: single word, long selection, Vietnamese, bottom-right corner, input field, string with a token (the service worker's Network tab stays empty).
- [ ] **Step 6:** Commit `feat: new selection bubble`

### Task 4: Rewrite popup and history

**Files:** Create `popup.html`, `popup.js`; Modify `manifest.json` (`action.default_popup`), `lib.js`, `test.js`

**Interfaces — Consumes:** message `rewrite`, `storage.session.rewrite|history`, `ui.js`. **Produces:** `isStale(state, now): boolean` in `lib.js`.

- [ ] **Step 1: Test**
```js
assert.ok(L.isStale({ status: 'loading', startedAt: 0 }, 30001));
assert.ok(!L.isStale({ status: 'loading', startedAt: 0 }, 29000));
assert.ok(!L.isStale({ status: 'done', startedAt: 0 }, 99999));
```
- [ ] **Step 2:** `node test.js` → FAIL
- [ ] **Step 3:** Implement `isStale`, and the 560px popup per the sections "Rewrite window", "History", "Error states": draft in `storage.session`, render from `onChanged`, clear/undo, reopen a history entry, reading speed.
- [ ] **Step 4:** `node test.js && node --check popup.js` → PASS. Try: close the popup while loading, paste 600 characters, clear then undo, missing key.
- [ ] **Step 5:** Commit `feat: rewrite popup with session history`

### Task 5: Settings and overall check

**Files:** Modify `options.html`, `options.js`

- [ ] **Step 1:** The "Kiểm tra key" (Check key) button sends `checkKey` and shows the result by `errorKind` in a `role="status"` region; uses `tokens.css`.
- [ ] **Step 2:** `node test.js` → PASS
- [ ] **Step 3:** The user tests with a real key following the spec's "Testing" section and the "Review Focus" above; light and dark.
- [ ] **Step 4:** Commit `feat: key check on options page`
