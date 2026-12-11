# Video Subtitle Hover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resting the pointer on a subtitle word shows its in-context meaning, with a button to translate the sentence.

**Architecture:** A new content script `video.js` finds the word under the pointer by measuring text rects inside the video's player, then opens the existing popup in `content.js`. Pure text logic lives in `lib.js`. `background.js` is unchanged (its `translate` message already caches and records history).

**Tech Stack:** Plain JavaScript, MV3 content scripts, `Intl.Segmenter`, `node test.js`.

**Spec:** `docs/superpowers/specs/2026-12-10-video-subtitle-hover-design.md`

## Global Constraints

- No new dependencies, permissions or per-site selector lists.
- Hover delay 300 ms; close grace 100 ms, playback resumes 400 ms later. Pause on hover; resume only if the hover paused it.
- Hover lookups always send `mode: 'context'` and must not change the stored `mode`.
- Setting `videoHover` in `chrome.storage.local`, default `true`.
- UI copy and code comments in English. Button label: `Translate sentence`.

## Before starting

The working tree has uncommitted changes that include `lib.js` and `test.js`. The owner commits or stashes them first, so task commits stay clean.

## Review Focus

- Fullscreen player: the popup is visible and placed next to the word (Task 2).
- Pointer travels from the word into the popup: it stays open (Task 3).
- Text of player buttons, menus and sliders: never triggers a popup (Task 3).
- Page swaps the `<video>` without reload (YouTube navigation): hover still works, old caption history is dropped (Task 3).
- Languages without spaces (Japanese, Chinese): one word is picked, not the whole line (Task 1).

---

### Task 1: Text helpers

**Files:** Modify `lib.js` (add to `api`), `test.js` (append).

**Interfaces, Produces:**
- `wordAt(text: string, offset: number): {word: string, start: number, end: number} | null` (`Intl.Segmenter`, `isWordLike`, and the word must contain `\p{L}`)
- `addLine(lines: string[], line: string): string[]` (returns a new array, newest last, at most 6; a line that extends the last one replaces it; words overlapping the end of the last one are dropped, for rolling captions)
- `sentenceFrom(lines: string[], visible: string): string` (earlier text after the last `. ! ? … 。 ！ ？`, joined with `visible`; if the earlier lines have no such mark, just `visible`; at most the last 1000 characters)

- [ ] **Step 1: Write the failing tests**

```js
{
  const at = (t, i) => L.wordAt(t, i)?.word;
  assert.strictEqual(at('We need to figure out', 12), 'figure');
  assert.strictEqual(at("don't stop", 2), "don't");
  assert.strictEqual(at('a, b', 1), undefined);
  assert.strictEqual(at('12:30 / 45:00', 1), undefined);
  assert.strictEqual(at('私は学生です', 2), '学生');
  assert.deepStrictEqual(L.addLine(['we need'], 'we need to'), ['we need to']);
  assert.deepStrictEqual(L.addLine(['one two three'], 'two three four'), ['one two three', 'four']);
  assert.deepStrictEqual(L.addLine(['a'], 'a'), ['a']);
  assert.strictEqual(L.addLine(['1', '2', '3', '4', '5', '6'], '7').length, 6);
  assert.strictEqual(L.sentenceFrom(['Done. We need to', 'figure out'], 'figure out'), 'We need to figure out');
  assert.strictEqual(L.sentenceFrom(['so we need', 'to figure'], 'to figure'), 'to figure');
  console.log('ok subtitles');
}
```

`visible` is the caption on screen; the "earlier" lines are those not contained in it.

- [ ] **Step 2:** `node test.js`. Expected: FAIL, `L.wordAt is not a function`.
- [ ] **Step 3:** Implement the three functions and export them.
- [ ] **Step 4:** `node test.js`. Expected: `ok subtitles`.
- [ ] **Step 5:** Commit `lib.js test.js`: `feat: subtitle word and sentence helpers`.

### Task 2: Popup can be opened by code

**Files:** Modify `content.js`.

**Interfaces, Produces:**
- `openPopup({text, context, title, rect, sentence?, mode?, onClose?}): Promise<void>`: `rect` is viewport coordinates; `mode: 'context'` overrides the stored mode for this popup only; `onClose(reason)` runs once with `'escape' | 'click' | 'code'`.
- `hide(reason = 'code')`, `box`, `host`, `selected` stay global for `video.js`.

- [ ] **Step 1:** Move the second half of `open()` (settings, stylesheet, append, `run()`) into `openPopup`; `open()` builds its blocks and calls it.
- [ ] **Step 2:** Append `host` to `document.fullscreenElement || document.documentElement`; inside a fullscreen element use zero scroll offsets in `openPopup` and `place()`.
- [ ] **Step 3:** In `showResult`, when `selected.sentence` differs from `selected.text`, add a `Translate sentence` button that sets `selected.text` and `selected.blocks` to the sentence and calls `run()`.
- [ ] **Step 4:** Reload the extension; select text on an article. Expected: same popup as before, no new button, Escape and outside click close it.
- [ ] **Step 5:** Commit `content.js`: `refactor: open the translation popup from code`.

### Task 3: Hover on subtitles

**Files:** Create `video.js`. Modify `manifest.json` (append `video.js` after `content.js`), `pack.sh` (copy `video.js`), `docs/superpowers/specs/2026-12-10-video-subtitle-hover-design.md` (status: approved).

**Interfaces:** Consumes Task 1 helpers and Task 2 `openPopup`, `hide`.

Decisions:
- On `mousemove` (capture, no button held, no selection popup open), after 300 ms rest: pick the visible `<video>` whose rect contains the point.
- Player root: the highest ancestor of the video whose rect is within 10% of the video's width and height, else the video's parent.
- Hit test: walk text nodes under the root and compare `Range.getClientRects()` with the point. This ignores overlays and `pointer-events`. Skip text inside `button, a, input, select, [role=button], [role=slider], [role=menu], [role=menuitem]`, invisible elements, and our own `host`. Use `wordAt` on the character under the pointer.
- `visible`: text of the nodes in the word's caption block (vertical gap under one line height from each other).
- History: a `MutationObserver` on the root, throttled to 250 ms, feeds `addLine` with the text found in the lower half of the video. Reset when the video element or its `src` changes.
- Call `openPopup({text: word, context: lines.join(' '), sentence: sentenceFrom(lines, visible), title: document.title, rect, mode: 'context', onClose})`.
- Close when the pointer is off both the word rect (padded 6 px) and `host` for 100 ms, unless a field in the popup has focus. Playback resumes 400 ms after that.
- Pause if playing; resume in `onClose` for `'escape'` and `'code'`, not for `'click'` (the player's own click toggles it).

- [ ] **Step 1:** Implement `video.js` and register it.
- [ ] **Step 2:** `node test.js`, then `./pack.sh`. Expected: tests pass; `unzip -l dist/*.zip` lists `video.js`.
- [ ] **Step 3:** On YouTube with captions on, check: hover pauses and shows the word; moving into the popup keeps it; leaving resumes; Escape resumes; clicking the video does not double-toggle; `Translate sentence` works; fullscreen works; play and volume buttons do nothing; open another video from the sidebar and hover again.
- [ ] **Step 4:** Commit `video.js manifest.json pack.sh docs/superpowers`: `feat: hover a subtitle word to translate it`.

### Task 4: Native `<track>` captions

**Files:** Modify `video.js`.

Decisions:
- While the pointer is over a video with a `showing` subtitle or caption track, set it to `hidden` and draw `cue.getCueAsHTML().textContent` of its active cues in a bottom-centred div inside the video's parent (white on 75% black); update on `cuechange`. On leaving, restore `showing` and remove the div. The Task 3 hit test then finds the text.
- Skip when `document.fullscreenElement` is the `<video>` itself: nothing can be drawn over it.
- Add the comment `shortcut: while hovering, the native caption menu shows "off"; draw our own toggle if users ask.`

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Check on a page that uses `<track>` captions (for example the MDN `<track>` example): captions look present while hovering, a word opens the popup, native captions return after leaving.
- [ ] **Step 3:** Commit `video.js`: `feat: hover words in native video captions`.

### Task 5: Setting and disclosures

**Files:** Modify `options.html`, `options.js`, `video.js`, `docs/privacy.md`, `store/LISTING.md`.

- [ ] **Step 1:** Add `<section class="panel" data-part="video">` with title `Video subtitles` and a switch `Show meaning when hovering a word` bound to `videoHover`.
- [ ] **Step 2:** `video.js` reads `videoHover` and follows `chrome.storage.onChanged`; when off it observes and pauses nothing.
- [ ] **Step 3:** Privacy policy: add a row for hovering a subtitle word (word, recent caption text, page title; Gemini or Groq with the user's key, Google Translate as fallback; kept in history), and change "nothing leaves the page until you select text..." to include hovering a subtitle word. Add one feature line to `store/LISTING.md`.
- [ ] **Step 4:** Toggle off, hover on YouTube: nothing happens. Toggle on: works without reload.
- [ ] **Step 5:** `node test.js`, commit these files: `feat: setting and privacy notes for subtitle hover`.
