# Highlight Translate v2: design

## Purpose
IT workers in Vietnam read and write work English: highlight text to understand it, type a sentence to get it written in the right tone, listen to English sentences and copy them.

## Scope
In: highlight bubble (direct / contextual), rewrite window (Chat / Polite), IPA, English listening and copying.
Also in: a quick button to clear the previous sentence, in-session history.
Out: persistent history, keyboard shortcuts, accounts, sync, languages other than English–Vietnamese, per-site disabling, voice recording.

## Constraints
- Chrome MV3, plain JavaScript, no build, no libraries (as in the current code).
- Free: Google Translate for direct mode, Gemini (user supplies their own key) for context and rewriting.

## Approach
1. **(Chosen)** Extend the current code; the service worker calls every API; the popup and content script only display. Little new code, and closing the popup does not lose the result.
2. The popup calls Gemini itself: simpler, but closing the popup kills the running request.
3. Rewrite in React/Vite: easier UI structure, but adds an unnecessary build step.

The user chose: include all review results, and **highlighting translates immediately**.

## UI (per the v4 mockup that was reviewed)

### Colors and type
| Role | Light | Dark |
|---|---|---|
| Brand (button background, track) | #85CED1 | #85CED1 |
| Text on brand | #0B3B3D | #0B3B3D |
| Accent text/icon | #1D5F62 | #85CED1 |
| Secondary, muted, placeholder text | #6B6A64 | #A8A79F |
| Orange (Polite) | #C2410C on #FFF7ED | #FB923C on rgba(251,146,60,.12) |
| Input border | #3A8C90 1px | #3A8C90 1px |
| Card border | #C9E9EA 1px | rgba(133,206,209,.28) |

- Light/dark follows `prefers-color-scheme`.
- Fonts: Plus Jakarta Sans bundled in the extension (not loaded from the web); IPA uses bundled Charis SIL, 14px.
- English sentences 16px; smallest text 12px.
- `:focus-visible`: 2px outline in the accent color, offset 2px. Buttons 36px.

### Highlight bubble (320px)
- The main line is the translation, largest. English source + IPA + speaker + copy above it.
- Highlighting Vietnamese: source on top (secondary text), the English version is the main line with IPA, speaker, copy.
- Direct: part of speech and a few synonyms if available. Contextual: one explanatory sentence.
- At the bottom of the bubble: the "✨ Theo ngữ cảnh" (✨ In context) switch (off by default, remembers the choice) and a settings button. Switch on: border #1D5F62 1.5px, knob #0B3B3D; off: border and knob #6F6E68; `role="switch"`.
- Flipping the switch re-translates the current selection immediately.
- Has a drop shadow to separate it from the page.
- Long selection: the source part is clamped to 2 lines with "Xem thêm" (See more); the switch row is pinned at the bottom; only the middle part scrolls.
- Loading: skeleton inside the bubble, the switch stays usable. Direct mode offline or rate-limited: a message with a "Thử lại" (Retry) button.

### Rewrite window (560px wide, max 600px tall, scrollable)
- Title, reading speed button 1x/0.75x (speaker icon next to the number, tooltip "Tốc độ đọc" (Reading speed)), settings.
- Clear button (icon, `aria-label="Xoá, viết câu mới"` (Clear, write a new sentence)) in the corner of the input (leave right padding so text does not slide under the button), shown when there is text or a result: clears the input, the draft and the displayed result, and returns focus to the input. Does not clear history. After clearing it shows "Đã xoá · Hoàn tác" (Cleared · Undo) for 5 seconds; undo restores both the sentence and the result.
- The input auto-grows up to about 5 lines, then scrolls; counter /500; no visible text label (has an `aria-label`), placeholder "Gõ tiếng Việt, tiếng Anh hoặc trộn cả hai…" (Type Vietnamese, English or a mix of both…). Over 500: the counter turns red with the text "Quá dài" (Too long) and "Viết lại" is locked, no silent truncation.
- "Viết lại" (Rewrite) button (no keyboard shortcut).
- When a result exists, scroll to the first card.
- Two stacked cards: "Chat · Slack/Teams · A1" and "Polite · Email/Formal · A2/B1": English sentence, IPA, Vietnamese meaning, speaker, copy.

- A "Lịch sử" (History) section at the very bottom, collapsible, newest on top.

### History
- Includes both highlight translations and rewritten sentences.
- Stored in `chrome.storage.session` (lost when the browser is closed or the extension reloads), written by the service worker, at most **30 rewrites and 30 highlight translations, limits kept separate**. Duplicates are the same type and same source (direct and contextual for the same selection are one entry, keeping the newest result); a duplicate entry moves to the top.
- Each entry: type, time, source, result. Shows the English sentence and the Vietnamese meaning, with speaker and English copy. Each entry is clamped to 2 lines; rewrite entries show the Chat sentence. Rewrite entries have a chevron and hover: clicking puts the source sentence and the two result cards at the top of the popup. If the input holds a sentence not yet rewritten, it is replaced and "Hoàn tác" (Undo) shows for 5 seconds. The entry's speaker and copy do not trigger reopening.
- A "Xoá lịch sử" (Clear history) button, also with "Đã xoá · Hoàn tác" (Cleared · Undo) for 5 seconds. Closing the popup ends the right to undo. Empty state: "Chưa có gì trong phiên này" (Nothing in this session yet).
- Only successful results are recorded; strings blocked by the secret filter never enter history.

### Common rules for speaker and copy
Icon only (with `aria-label`), **always English**. After copying the icon becomes ✓ for 1.5 seconds and a `role="status"` region announces "Đã sao chép" (Copied).

## Behavior

### Pre-send filter (shared by the bubble and the rewrite window)
- Lives in the service worker, runs before **every** external API call (Google, Gemini, dictionary).
- Secret-like strings: URLs, emails, unbroken strings of ≥20 characters mixing letters and digits, JWTs, keys with familiar prefixes (`sk-`, `ghp_`, `AIza`).
- A selection or typed sentence containing such a string is not sent, and shows "Không gửi: đoạn này giống mật khẩu, key hoặc địa chỉ riêng" (Not sent: this text looks like a password, key or private address). Surrounding context has the string masked before sending.
- A selection is at most 1000 characters; beyond that it shows "Đoạn quá dài (tối đa 1000 ký tự)" (Selection too long (max 1000 characters)). Context is at most 600 characters per side.
- The filter does not recognize customer names or internal content; the privacy notice must say this clearly.

### Highlight bubble
- Does not auto-translate when selecting inside `input`, `textarea`, `contenteditable`.
- Applies the shared filter (section "Pre-send filter").
- First time context is turned on: shows a notice with two buttons "Đồng ý" (Agree) and "Huỷ" (Cancel); **nothing is sent** to Gemini before "Đồng ý" is clicked. "Huỷ" turns the switch back off. Content: the selection and up to 600 characters per side are sent to Gemini, the free tier may use data to improve its products, do not turn it on on pages holding internal data. While context is on, the switch is always shown in the bubble and the source line says "đã gửi đoạn xung quanh cho Gemini" (surrounding text sent to Gemini).
- Position: measured after every render, clamped to the viewport, flipped above if there is not enough room; `width:min(320px,100vw - 16px)`, `max-height:min(420px,80vh)`, scrollable. A zero rect is ignored.
- Each request has an incrementing `requestId`; stale results are dropped.
- A mouse that starts inside the bubble does not trigger a new translation; events are stopped from propagating from the bubble to the page.
- Esc closes the bubble. The bubble does not steal focus on its own; there is no shortcut to open it. Closing the bubble stops speech.
- `role="dialog"` with an `aria-label`.

### Rewrite window
- Saves the draft to `chrome.storage.session` while typing.
- The service worker calls Gemini and writes `{input, status, result, error, requestId, startedAt}`; the popup renders from storage + `onChanged`. `loading` for more than 30 seconds counts as an error.
- While running, the button is locked. The same sentence comes from cache.
- Editing the sentence after a result exists dims the result (it is stale).
- Loading: skeleton (animation off under `prefers-reduced-motion`).

### Error states (shown in place, keeping the typed sentence)
| Situation | Display |
|---|---|
| No key yet | "Nhập key Gemini" (Enter Gemini key) + a button to open settings (the content script asks the service worker to open it) |
| Wrong key (400 API_KEY_INVALID, 403) | "Key không hợp lệ" (Invalid key) + open settings |
| 429 | "Hết lượt miễn phí, thử lại sau" (Free quota used up, try again later) (with seconds if the API returns them) |
| Offline / other error | a message + retry button |

If the bubble in contextual mode errors, it falls back to Google Translate and states the reason. The settings page adds a "Kiểm tra key" (Check key) button.

### IPA
- Direct: single words only, taken from `api.dictionaryapi.dev` (tried with "deploy"; needs an added host permission). If unavailable, hide the IPA line.
- Context and rewrite: Gemini returns IPA (may be wrong, accepted).
- Google's `dt=rm` did not return English phonetics in the trial, not used.

### Speech
`speechSynthesis`, `en-*` voice (prefer voices installed on the machine), wait for `voiceschanged`, `cancel()` before speaking, split long text by sentence. The rate is stored in storage and shared by both places. With no English voice, disable the button with an explanation.

## Gemini
One rewrite request returns JSON `{chat:{en,ipa,vi}, polite:{en,ipa,vi}}`. The context request returns `{english, ipa, translation, note}` (`english` is the English side whether the source is English or Vietnamese). Page content and user sentences are placed in tags and must not be treated as instructions.

## Testing
- `node test.js`: result parsing, secret-string filter and length limits, history limits and de-duplication by type, position clamping, error classification.
- Manual test in Chrome with a real key: both modes, Vietnamese, screen edges, closing the popup midway, light/dark.

## Left to the builder
File split, function names, SVG icons, cache TTL.

## Unverified
The model name `gemini-3.5-flash-lite` worked with the user's key (screenshot dated 2026-12-05). The free tier's quota and data terms are not verified.

## Smaller option (if wanted)
Drop the bundled fonts: fewer files and less code, in exchange for IPA rendering in the machine's font.
