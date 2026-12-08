# Popup Modes, Sentence Correction and Saved-Sentence Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the popup a Translate and a Rewrite mode, correct sentences already in the target language, let users save sentences, and review them on a new page with AI-made exercises and Anki-style self rating.

**Architecture:** Pure logic (word diff, SM-2, saved-item rules, merge) goes in `lib.js` and is unit-tested in `test.js`. The service worker (`background.js`) keeps making every API call: it gains a translate job for the popup, a correction-aware rewrite, the saved store with its "Saved" sheet tab, and exercise generation. `ui.js` gets the shared widgets; `popup.*` is reworked into two tabs; `review.html`/`review.js` is a new extension page opened in a tab.

**Tech Stack:** Chrome MV3, plain JavaScript (no build, no libraries), `chrome.storage`, Google Sheets API, Gemini/Groq via the existing `ai()` helper, Node `assert` tests in `test.js`.

**Spec:** `docs/superpowers/specs/2026-12-08-popup-modes-and-review-design.md`

## Global Constraints

- Plain JavaScript, no build step, no new dependencies.
- Only `background.js` calls external APIs; pages send `chrome.runtime.sendMessage`.
- UI strings in English. Code, comments and docs in English.
- Popup width 560px; Chrome caps popup height at 600px.
- Colours only from `tokens.css` variables. Blue (`--chat`) = Casual/Corrected, orange (`--org`) = Polite; the Translate card and the Saved pill are neutral.
- Mode switch: selected button `--ink` background with `--bg` text; other button `--text`, weight 500; no sliding thumb; 150ms colour fade, none under `prefers-reduced-motion`.
- The primary Translate/Rewrite button keeps its current blue (`--brand` is overridden to `--chat` in `popup.html`); the Review count is a neutral pill (`--soft` background, `--text`).
- Icon buttons 32px; quick clear × is 13px, muted, reduced opacity, full on hover/focus.
- Rewrite input max 500 characters; counter shows from 400 characters.
- `node test.js` must pass after every task (`pack.sh` refuses to build otherwise).
- Every new user-text field sent to a model goes through `data()` (no tag injection) and `checkText()`.

## Review Focus

1. **A mixed Vietnamese/English sentence** must get the normal Casual/Polite rewrite, not correction mode → Task 2 prompt test.
2. **The same sentence saved twice** (from a result card and from History, different spacing or case) must be one saved item → Task 1 `savedKey` test, Task 4 `saveItem` test.
3. **Two devices editing the same saved item**, including one removing it, must converge to the newer change and not resurrect a removed item → Task 1 `mergeSaved` tests.
4. **Review with no API key and type Mix** must only produce offline types; an AI type chosen without a key is disabled → Task 8 `pickType` test.
5. **"Due today" near midnight**: a card due at 23:30 local time is due today; one due 00:30 tomorrow is not → Task 1 `isDue` test.

---

## File Structure

| File | Change | Responsibility |
|---|---|---|
| `lib.js` | modify | `wordDiff`, SM-2 (`newCard`, `schedule`, `intervalLabel`, `isDue`, `isKnown`), `savedKey`, `studyItem`, `mergeSaved` |
| `background.js` | modify | correction-aware rewrite, popup translate job, translate history rows, saved store + "Saved" tab sync, exercise generation, message routes |
| `ui.js` | modify | `modeSwitch`, `menuButton`, `saveButton`, `diffView`; `historyRow` uses a `⋯` menu |
| `popup.html` / `popup.js` | modify | two modes, per-tab state, header Review button, correction cards, Details, first-save note |
| `review.html` / `review.js` | create | review page |
| `options.js`, `ui.js` `mountSync` | modify | "Saved to learn" row, disconnect wording |
| `pack.sh` | modify | ship `review.html`, `review.js` |
| `test.js` | modify | tests for every task with logic |

---

### Task 1: Pure helpers in `lib.js`

**Files:**
- Modify: `lib.js` (add before `const api = {…}` and add every new name to `api`)
- Test: `test.js` (new block after the `ok lib` block)

**Interfaces:**
- Produces (all on `api`, so `require('./lib.js')` in tests and globals in pages/worker):
  - `wordDiff(from: string, to: string) -> Array<[text: string, kind: 'same'|'del'|'add']>` — word-level, tokens split on whitespace, punctuation stays on its word; consecutive same-kind tokens are joined with a space.
  - `KNOWN_DAYS = 21`
  - `newCard(now: number) -> { ease: 2.5, interval: 0, reps: 0, due: now }`
  - `schedule(card, grade: 1|2|3|4, now: number) -> card` (interval in days, `due` in ms)
  - `intervalLabel(card, grade, now) -> string` ("< 1 min", "1 day", "3 days", "2 mo")
  - `isDue(card, now) -> boolean` — `card.due` ≤ end of the local day of `now`
  - `isKnown(card) -> boolean` — `interval >= KNOWN_DAYS`
  - `savedKey(sentence: string, lang: string) -> string`
  - `studyItem(entry, kind: 'chat'|'polite'|'translation', writeTo: string, now: number) -> SavedItem | null`
  - `mergeSaved(local: Record<string, SavedItem>, remote: Record<string, SavedItem>) -> { merged, toLocal: boolean, toRemote: boolean }`
- `SavedItem`: `{ key, sentence, meaning, source, lang, from, kind, extra: { ipa, reading, phrases }, card, savedAt, updatedAt, deleted? }`

- [ ] **Step 1: Write the failing tests**

```js
{
  const L = require('./lib.js');
  assert.deepStrictEqual(L.wordDiff('Let try checkf it frist', "Let's try checking it first."),
    [['Let', 'del'], ["Let's", 'add'], ['try', 'same'], ['checkf', 'del'], ['checking', 'add'], ['it', 'same'], ['frist', 'del'], ['first.', 'add']]);
  assert.deepStrictEqual(L.wordDiff('same words', 'same words'), [['same words', 'same']]);

  const t0 = new Date(2026, 11, 8, 10, 0).getTime(), DAY = 864e5;
  const c0 = L.newCard(t0);
  assert.deepStrictEqual(c0, { ease: 2.5, interval: 0, reps: 0, due: t0 });
  assert.ok(L.isDue(c0, t0)); // a new card is due the day it is saved
  const again = L.schedule(c0, 1, t0);
  assert.strictEqual(again.due, t0 + 60e3);
  assert.strictEqual(again.reps, 0);
  const good1 = L.schedule(c0, 3, t0);
  assert.deepStrictEqual([good1.interval, good1.reps], [1, 1]);
  const good2 = L.schedule(good1, 3, t0 + DAY);
  assert.strictEqual(good2.interval, 3);
  const good3 = L.schedule(good2, 3, t0 + 4 * DAY);
  assert.strictEqual(good3.interval, Math.round(3 * 2.5)); // 8
  assert.strictEqual(L.schedule(c0, 4, t0).interval, 3);
  assert.strictEqual(L.schedule(c0, 2, t0).interval, 1);
  assert.ok(L.schedule(c0, 1, t0).ease >= 1.3 && L.schedule(c0, 1, t0).ease < 2.5);
  assert.strictEqual(L.intervalLabel(c0, 1, t0), '< 1 min');
  assert.strictEqual(L.intervalLabel(c0, 4, t0), '3 days');
  assert.ok(!L.isKnown({ interval: 20 }) && L.isKnown({ interval: 21 }));

  // Review Focus 5: local-day boundary
  const late = new Date(2026, 11, 8, 23, 30).getTime(), nextDay = new Date(2026, 11, 9, 0, 30).getTime();
  assert.ok(L.isDue({ due: late }, t0));
  assert.ok(!L.isDue({ due: nextDay }, t0));

  // Review Focus 2: same sentence, different spacing/case
  assert.strictEqual(L.savedKey("  Let's  try it. ", 'en'), L.savedKey("let's try it.", 'en'));
  assert.notStrictEqual(L.savedKey('hi', 'en'), L.savedKey('hi', 'fr'));

  // studied side is always writeTo
  const rw = { type: 'rewrite', source: 'mai check bug', result: { from: 'vi', to: 'en',
    chat: { text: "I'll check the bug tomorrow.", meaning: 'Mai mình xem lỗi.' }, polite: { text: 'I will look into it.', meaning: 'Tôi sẽ xem.' } } };
  const s1 = L.studyItem(rw, 'polite', 'en', t0);
  assert.deepStrictEqual([s1.sentence, s1.meaning, s1.lang, s1.kind], ['I will look into it.', 'Tôi sẽ xem.', 'en', 'polite']);
  assert.deepStrictEqual(s1.card, L.newCard(t0));
  const enToVi = { type: 'translate', source: 'Pushed back to Friday.', result: { from: 'en', to: 'vi', translation: 'Dời sang thứ Sáu.' } };
  const s2 = L.studyItem(enToVi, 'translation', 'en', t0);
  assert.deepStrictEqual([s2.sentence, s2.meaning], ['Pushed back to Friday.', 'Dời sang thứ Sáu.']);
  assert.strictEqual(L.studyItem({ type: 'translate', source: 'Bonjour', result: { from: 'fr', to: 'vi', translation: 'Chào' } }, 'translation', 'en', t0), null);

  // Review Focus 3: newer wins, removal is not resurrected
  const a = { ...s1, updatedAt: 1 }, b = { ...s1, meaning: 'new', updatedAt: 2 }, gone = { ...s1, deleted: true, updatedAt: 3 };
  let m = L.mergeSaved({ [a.key]: a }, { [b.key]: b });
  assert.strictEqual(m.merged[a.key].meaning, 'new'); assert.ok(m.toLocal && !m.toRemote);
  m = L.mergeSaved({ [a.key]: gone }, { [b.key]: b });
  assert.ok(m.merged[a.key].deleted); assert.ok(m.toRemote && !m.toLocal);
  m = L.mergeSaved({}, { [a.key]: a });
  assert.ok(m.toLocal && !m.toRemote);
  console.log('ok saved');
}
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `L.wordDiff is not a function`.

- [ ] **Step 3: Implement in `lib.js`**
  - `wordDiff`: LCS table over the two token arrays; walk back to emit `del`/`add`/`same`, deletions before additions at the same position; then join runs of the same kind with `' '`.
  - SM-2 rules (pinned by the tests):
    - grade 1 (Again): `reps = 0`, `interval = 0`, `ease = max(1.3, ease - 0.2)`, `due = now + 60_000`.
    - grade 2 (Hard): `interval = max(1, round(interval * 1.2))`, `ease = max(1.3, ease - 0.15)`, `reps + 1`.
    - grade 3 (Good): `reps 0 → 1 day`, `reps 1 → 3 days`, else `round(interval * ease)`; `reps + 1`.
    - grade 4 (Easy): `reps 0 → 3 days`, else `round(goodInterval * 1.3)`; `ease + 0.15`; `reps + 1`.
    - grades 2–4: `due = now + interval * 864e5`.
  - `intervalLabel`: `< 1 min` for 0; `1 day`, `N days` below 30; `N mo` from 30 (`round(days / 30)`).
  - `savedKey`: `` `${baseLang(lang)}|${sentence.trim().replace(/\s+/g, ' ').toLowerCase()}` ``.
  - `studyItem`: rewrite → the `kind` version when `sameLang(result.to, writeTo)`; translate → `translation` as sentence when `sameLang(result.to, writeTo)`, else `source` as sentence with `translation` as meaning when `sameLang(result.from, writeTo)`, else `null`. `extra` takes `ipa`, `reading`, `phrases` from the version/result when present (else `''`/`[]`). `savedAt = updatedAt = now`, `card = newCard(now)`.
  - `mergeSaved`: per key the higher `updatedAt` wins (tie → local); `toLocal` when any remote item won or was missing locally; `toRemote` when any local item won or was missing remotely.

- [ ] **Step 4: Run** `node test.js` — Expected: prints `ok saved`, exit 0.

- [ ] **Step 5: Commit** — `git add lib.js test.js && git commit -m "feat: word diff, SM-2 scheduling and saved-item helpers"`

---

### Task 2: Correction-aware rewrite in `background.js`

**Files:**
- Modify: `background.js` (`rewritePrompt`, `REWRITE_SCHEMA`, `rewrite`, exports)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `REWRITE_SCHEMA` gains `kind` (STRING, required: `"rewrite"` or `"correction"`), `correct` (BOOLEAN), `why` (STRING), `phrases` (ARRAY of OBJECT `{ phrase, meaning }`); `VERSION` gains `ipa`, `reading` (optional STRING).
  - `rewriteResult(j, langs) -> RewriteResult` (exported, pure):
    `{ chat: { text, meaning, ipa, reading }, polite: { … }, from, to, kind: 'rewrite'|'correction', correct: boolean, why: string, phrases: Array<{ text, meaning }> }`.
    For `kind === 'rewrite'` it returns `correct: false`, `why: ''`, `phrases: []`, and no `ipa`/`reading` on versions (today's fields).
- The session `rewrite` state shape is unchanged except `result` is now a `RewriteResult`.

- [ ] **Step 1: Write the failing tests**

```js
{
  const p = B.rewritePrompt('Let try checkf it frist', { writeFrom: 'vi', writeTo: 'en' });
  assert.ok(/kind/.test(p) && /correction/.test(p));
  assert.ok(/mix/i.test(p) && /"rewrite"/.test(p)); // Review Focus 1: mixed input is a rewrite, said in the prompt
  assert.ok(/Vietnamese/.test(p)); // why, meanings and reading are for a writeFrom speaker
  const j = { kind: 'correction', correct: false, why: 'try + V-ing', phrases: [{ phrase: 'try checking', meaning: 'thử kiểm tra' }],
    chat: { sentence: "Let's try checking it first.", meaning: 'Hãy thử…', ipa: '/lɛts/', reading: 'lét' },
    polite: { sentence: 'Shall we try checking it first?', meaning: 'Chúng ta…' } };
  const r = B.rewriteResult(j, { writeFrom: 'vi', writeTo: 'en' });
  assert.deepStrictEqual(r.phrases, [{ text: 'try checking', meaning: 'thử kiểm tra' }]);
  assert.deepStrictEqual([r.kind, r.correct, r.chat.ipa, r.polite.ipa], ['correction', false, '/lɛts/', '']);
  const plain = B.rewriteResult({ ...j, kind: 'rewrite' }, { writeFrom: 'vi', writeTo: 'en' });
  assert.deepStrictEqual([plain.why, plain.phrases, 'ipa' in plain.chat], ['', [], false]);
  console.log('ok correction');
}
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `B.rewriteResult is not a function`.

- [ ] **Step 3: Implement**
  - `rewritePrompt`: keep today's text, and add: decide `kind` — `"correction"` only when the whole input is already in `${T}`; a mix of `${F}` and `${T}`, or `${F}`, is `"rewrite"`. In correction: `chat` is the minimal correction of the user's sentence (change only what is wrong), `polite` a more formal version; `correct` true when nothing needed changing; `why` one or two short sentences in `${F}`; `phrases` 1–3 items worth remembering with meaning in `${F}`; each version's `ipa` (IPA for English, else a common romanization or empty) and `reading` (how a `${F}` speaker would sound it out in `${F}` script, empty if none).
  - `rewrite()`: required paths add `'kind'`; map with `rewriteResult(j, langs)`.
  - Export `rewriteResult`.

- [ ] **Step 4: Run** `node test.js` — Expected: prints `ok correction`, exit 0.

- [ ] **Step 5: Commit** — `git add background.js test.js && git commit -m "feat: correction mode for sentences already in the target language"`

---

### Task 3: Popup translate job and translate history

**Files:**
- Modify: `background.js` (`rewrite` → shared `runJob`, new `translateText`, `itemOf`, `sheetItems`, message route)
- Test: `test.js`

**Interfaces:**
- Produces:
  - `runJob(slot: 'rewrite'|'translate', input: string, max: number, work: (input, langs) => Promise<result>, type: 'rewrite'|'translate')` — today's `rewrite` body generalised; writes `chrome.storage.session[slot]` as `{ input, requestId, startedAt, status: 'loading'|'done'|'error', result?, error? }` and records history of `type` on success.
  - `rewrite(input)` = `runJob('rewrite', input, 500, …, 'rewrite')` (behaviour unchanged).
  - `translateText(input)` = `runJob('translate', input, 1000, …, 'translate')`; work calls `translate({ text: input, mode })` with `mode` from `chrome.storage.local` (default `'context'`), throws its `error`/`blocked` as a job error; result is today's translate result object (`{ from, to, translation, ipa, note, via, … }`).
  - Message `{ type: 'translateText', input }` → `{ ok: true }` (state arrives via `storage.onChanged`, like rewrite).
  - `itemOf(row)` returns `result: { from, to, translation: text }` for `type === 'translate'`; `sheetItems` keeps `rewrite` and `translate` rows (old `select` rows stay hidden).

- [ ] **Step 1: Write the failing tests** (inside the async block with the fake `chrome`/`fetch`)

```js
  {
    const item = { type: 'translate', source: 'Pushed back.', time: Date.parse('2026-12-08T00:00:00Z'), result: { from: 'en', to: 'vi', translation: 'Bị dời.' } };
    const back = B.itemOf(B.rowOf(item));
    assert.deepStrictEqual([back.type, back.result.translation, back.result.from], ['translate', 'Bị dời.', 'en']);
    globalThis.fetch = async () => reply([[['Bị dời.', 'Pushed back.']], null, 'en']);
    chrome.storage.local.m.mode = 'direct';
    await B.translateText('Pushed back.');
    const s = chrome.storage.session.m.translate;
    assert.deepStrictEqual([s.status, s.result.translation], ['done', 'Bị dời.']);
    assert.strictEqual(chrome.storage.session.m.history[0].type, 'translate');
    console.log('ok popup translate');
  }
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `B.itemOf is not a function`.
- [ ] **Step 3: Implement** the interfaces above; export `itemOf`, `translateText`.
- [ ] **Step 4: Run** `node test.js` — Expected: prints `ok popup translate`, exit 0, and the earlier rewrite tests still pass.
- [ ] **Step 5: Commit** — `git add background.js test.js && git commit -m "feat: translate from the popup with its own history"`

---

### Task 4: Saved store and the "Saved" sheet tab

**Files:**
- Modify: `background.js`
- Test: `test.js`

**Interfaces:**
- Consumes: `savedKey`, `mergeSaved`, `schedule`, `newCard` (Task 1).
- Produces:
  - `chrome.storage.local.saved: Record<key, SavedItem>` (tombstones keep `deleted: true`).
  - `saveItem(item: SavedItem) -> { ok, item }` — upsert by key; re-saving an existing live key keeps its `card` and `savedAt`, updates fields and `updatedAt`; re-saving a tombstone revives it with a new card.
  - `removeSaved(key) -> { ok }` — sets `deleted: true`, `updatedAt: now`.
  - `rateSaved(key, grade) -> { ok, item }` — `card = schedule(card, grade, now)`, `updatedAt = now`.
  - `SAVED_HEADER = ['Key', 'Sentence', 'Meaning', 'Source', 'Language', 'From', 'Kind', 'Extra', 'Card', 'Saved at', 'Updated at', 'Deleted']`
  - `savedRowOf(item) -> string[]` / `savedItemOf(row) -> SavedItem` (Extra and Card are JSON; times ISO; `Deleted` is `'TRUE'` or `''`, and `savedItemOf` sets `deleted: true` only for `'TRUE'`, leaving the key out otherwise, so a round trip is exact).
  - `syncSaved()` — like `syncSettings`: read `Saved!A2:L` (create the tab on 400, like `readSettings`), `mergeSaved`, write local when `toLocal`, write the whole table with `values:batchUpdate` RAW when `toRemote`; serialised through its own promise chain; clears `savedDirty`.
  - A local change to `saved` sets `savedDirty` and calls `syncSaved()` debounced 2s; the `sheetRetry` alarm also runs it when `savedDirty`; `connectSheet` and `pullSheet` call it.
  - `disconnectSheet` also removes `saved`, `savedDirty`.
  - Messages: `saveItem {item}`, `removeSaved {key}`, `rateSaved {key, grade}`, `syncSaved`.

- [ ] **Step 1: Write the failing tests**

```js
  {
    const L = require('./lib.js'), now = Date.now();
    const base = L.studyItem({ type: 'translate', source: "Let's go.", result: { from: 'en', to: 'vi', translation: 'Đi thôi.' } }, 'translation', 'en', now);
    await B.saveItem(base);
    await B.rateSaved(base.key, 3);
    await B.saveItem({ ...base, key: L.savedKey("  let's   GO. ", 'en'), meaning: 'Đi nào.' }); // Review Focus 2
    const saved = chrome.storage.local.m.saved;
    assert.strictEqual(Object.keys(saved).length, 1);
    assert.strictEqual(saved[base.key].card.reps, 1); // progress kept on re-save
    assert.strictEqual(saved[base.key].meaning, 'Đi nào.');
    assert.deepStrictEqual(B.savedItemOf(B.savedRowOf(saved[base.key])), saved[base.key]);
    await B.removeSaved(base.key);
    assert.ok(chrome.storage.local.m.saved[base.key].deleted);
    chrome.storage.local.m.sheet = { id: 'x' };
    await B.disconnectSheet();
    assert.ok(!('saved' in chrome.storage.local.m));
    console.log('ok saved store');
  }
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `B.saveItem is not a function`.
- [ ] **Step 3: Implement** the interfaces; writes to `saved` go through one promise chain so two quick saves don't overwrite each other.
- [ ] **Step 4: Run** `node test.js` — Expected: prints `ok saved store`, exit 0.
- [ ] **Step 5: Commit** — `git add background.js test.js && git commit -m "feat: saved sentences with sheet sync"`

---

### Task 5: Shared widgets in `ui.js`

**Files:**
- Modify: `ui.js` (add icons `bookmark`, `dots`, `language`, `pencil`, `cards` to `PATHS`; add widgets; change `historyRow`; export on the returned object)
- Modify: `tokens.css` (styles for `.modes`, `.menu`, `.diff`, `.pill.saved`)

**Interfaces:**
- Produces:
  - `modeSwitch(modes: Array<{ id, label, icon }>, selected: string, onPick: id => void) -> HTMLElement` — `role=tablist` with `role=tab` buttons, `aria-selected`, roving `tabIndex`, Left/Right arrows; returns the element with a `.select(id)` method.
  - `menuButton(label: string, items: Array<{ label, icon, danger?, onSelect }>) -> HTMLElement` — `⋯` button with `aria-haspopup="menu"`, `aria-expanded`; menu `role=menu`/`menuitem`, Up/Down move, Esc or outside click closes, focus returns to the button.
  - `saveButton({ saved: boolean, label: string, onToggle: () => Promise<boolean> }) -> HTMLElement` — 32px bookmark, `aria-pressed`, title `Save “${label}” to learn` / `Saved. Remove from review`.
  - `diffView(parts) -> HTMLElement` — `del` parts `<del>` (struck, `--bad`) and `add` parts `<ins>` (2px underline, `--good` on `--good-bg`), each with an sr-only "removed:"/"added:" prefix.
  - `historyRow(item, { pick, onDelete, saved, onSave })` — the trash button is replaced by `menuButton('More actions', [save item, delete item])`; "Delete" opens today's inline confirm unchanged; "Save to learn"/"Remove from review" calls `onSave`; a saved row shows `.pill.saved` with the bookmark icon.

- [ ] **Step 1: Implement** the widgets and styles (mode switch values from Global Constraints: 220×36px frame, `--soft` track, 1px `--line` border, 2px padding and gap, buttons radius 6px, 13px/500 label, 15px icon; hover on the unselected button = 8% `--text` wash).
- [ ] **Step 2: Verify** — `node test.js` exits 0 (ui.js is not loaded by tests; this guards the rest). Visual check happens in Task 6.
- [ ] **Step 3: Commit** — `git add ui.js tokens.css && git commit -m "feat: mode switch, menu, save and diff widgets"`

---

### Task 6: Popup with two modes

**Files:**
- Modify: `popup.html`, `popup.js`

**Interfaces:**
- Consumes: Tasks 2, 3, 4, 5 (messages `rewrite`, `translateText`, `saveItem`, `removeSaved`; `modeSwitch`, `saveButton`, `menuButton`, `diffView`, `historyRow`; `studyItem`, `isDue`, `wordDiff`).
- Storage: `local.popupTab` (`'translate'|'rewrite'`, default `'rewrite'`); `session.draft` (rewrite, unchanged) and `session.translateDraft`; `session.rewrite` / `session.translate` job states; `local.firstSaveShown`.

- [ ] **Step 1: Header** — replace `<h1>` with `modeSwitch([{ id: 'translate', label: 'Translate', icon: 'language' }, { id: 'rewrite', label: 'Rewrite', icon: 'pencil' }])`. Right side, in order: pair chip (translate pair `translateFrom→translateTo` with "Auto" for `auto`, or the write pair; label "Languages: X to Y. Open settings"), Review button (`cards` icon + count pill; hidden while no live saved item; pill hidden at 0 due; label "Review: N sentences due"; click → `chrome.tabs.create({ url: 'review.html' })`), speed, cloud, gear.
- [ ] **Step 2: Per-tab input** — one textarea whose value, placeholder, hint and button label follow the tab; switching saves the draft to its session key. Hint: empty → "Type in {F}, {T} or a mix" / "Type or paste text to translate"; with text → "Enter to send · Shift+Enter new line". `#count` shown only from 400 characters (Rewrite limit 500, Translate 1000). Quick clear × per tab: clears that tab's draft and job state (`session.remove`), reopens History, focuses the textarea; hidden when there is no text and no result.
- [ ] **Step 3: Results** — Rewrite: cards titled "Chat · Slack/Teams" / "Polite · Email/Formal" as today, the first titled "Corrected" when `result.kind === 'correction'`; in correction the first card's sentence is `diffView(wordDiff(input, chat.text))` showing only `same`/`add` parts; `correct === true` shows the pill "Your sentence is already correct". Each card: speak, copy, `saveButton` (`studyItem(entry, 'chat'|'polite', writeTo, now)`). Details button (correction only, `aria-expanded`, `aria-controls`) toggles: "You wrote" (`diffView` with `del` and `same`), "Why", "Phrases to remember" chips, and `ipa · reading` inside each card; opening calls `scrollIntoView({ block: 'nearest' })`. Translate: one neutral card labelled with the target language name, speak, copy, save (`studyItem(entry, 'translation', writeTo, now)`; button hidden when it returns `null`).
- [ ] **Step 4: States** — loading skeletons for the active tab; error under the textarea with "Try again" (input kept); no-key warning only on Rewrite (Translate falls back to Google); a result restored on tab switch or popup reopen is drawn without updating the `aria-live` region (set `aria-live="off"` while restoring, back to `polite` after).
- [ ] **Step 5: History** — filtered by the tab's type; `historyRow` with `saved`/`onSave` ("Remove from review" asks "Remove from review? Progress is lost." when the item's `card.reps > 0`); empty lines "Your translations will show here." / "Your rewrites will show here."; the `<details>` closes while a result is shown and reopens on clear.
- [ ] **Step 6: First save** — after the first successful save ever, show inline `role=status` "Saved. Review it anytime" with an "Open review →" link; set `firstSaveShown`.
- [ ] **Step 7: Verify in the browser** — load the unpacked extension (`chrome://extensions` → Load unpacked → repo folder), open the popup, and check in light and dark: mode switch labels readable in both states; header fits on one line with a two-digit count; Rewrite of "mai mình check lại cái bug này" gives Chat/Polite; "Let try checkf it frist" gives Corrected with highlights and Details; "Let's try checking it first." shows the already-correct pill; Translate of an English sentence gives a Vietnamese card with a save button; save from a card and from History both produce one saved item; × clears only the current tab; `node test.js` exits 0.
- [ ] **Step 8: Commit** — `git add popup.html popup.js && git commit -m "feat: popup Translate and Rewrite modes with saving"`

---

### Task 7: Cloud panel entry and disconnect wording

**Files:**
- Modify: `ui.js` (`mountSync`)

- [ ] **Step 1: Implement** — when `saved` has live items, `mountSync` adds a row button "Saved to learn · {n} sentences, {d} due today" (external-link icon) that opens `review.html` in a tab; the disconnect warning becomes "Disconnect? History and saved sentences on this device will be cleared and new history won't be saved. The file stays in your Drive; connecting again picks it up." The panel redraws on `saved` changes.
- [ ] **Step 2: Verify** — popup cloud panel shows the row after one save, hides it after removing the last one; `node test.js` exits 0.
- [ ] **Step 3: Commit** — `git add ui.js && git commit -m "feat: saved sentences entry in the sync panel"`

---

### Task 8: Review page

**Files:**
- Create: `review.html`, `review.js`
- Modify: `pack.sh` (add `review.html review.js` to the `cp` list), `lib.js` (`pickType`), `test.js`

**Interfaces:**
- Consumes: `saved` (Task 4), `isDue`, `isKnown`, `intervalLabel`, `wordDiff` (Task 1), messages `rateSaved`, `removeSaved`, `syncSaved` (Task 4), `exercise` (Task 9), `speak`, `menuButton`, `diffView` (Task 5).
- Produces:
  - `OFFLINE_TYPES = ['flashcard', 'type', 'reorder', 'listen']`, `AI_TYPES = ['gap', 'choice', 'error', 'tone', 'make']` (in `lib.js`).
  - `pickType(chosen: string, hasKey: boolean, random: () => number) -> string` (in `lib.js`): `'mix'` → random from offline types, plus AI types only when `hasKey`; an AI type without a key → `'flashcard'`.
  - `local.reviewType` (last choice, default `'mix'`).

- [ ] **Step 1: Write the failing test**

```js
{
  const L = require('./lib.js');
  for (let i = 0; i < 50; i++) assert.ok(L.OFFLINE_TYPES.includes(L.pickType('mix', false, Math.random))); // Review Focus 4
  assert.strictEqual(L.pickType('gap', false, Math.random), 'flashcard');
  assert.strictEqual(L.pickType('gap', true, Math.random), 'gap');
  assert.ok(L.AI_TYPES.includes(L.pickType('mix', true, () => 0.99)));
  console.log('ok pick type');
}
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `L.pickType is not a function`. Implement `pickType` and the type lists; run again — Expected: `ok pick type`.
- [ ] **Step 3: Page** — `review.html` loads `tokens.css`, `lib.js`, `ui.js`, `review.js`. Title "Review saved sentences", "Learning: {writeTo name}". Three stat tiles (Due today = live items with `isDue`, Learning = live not known, Known = `isKnown`). Left: saved list of the current `writeTo`, each row with status icon + "Due today" / "Next review in N days" / "Known" and a `menuButton` with "Remove from review" (confirm "Remove from review? Progress is lost." when `card.reps > 0`). Right: `Type` `<select>` with "Mix" and optgroups "Works offline" / "Uses your API key" (AI options disabled with title "Add an API key in settings" when no key), counter "i / n".
- [ ] **Step 4: Exercises (offline)** — Flashcard (meaning → reveal sentence + IPA), Translate & type (meaning → textarea; reveal shows `diffView(wordDiff(answer, sentence))`), Reorder words (shuffled tile buttons into a slot; reveal shows the sentence), Listen & write (play button via `speak(sentence, lang)`; disabled with "No voice for {lang} on this device" when `pickVoice` finds none).
- [ ] **Step 5: Rating** — after reveal: typed field `readOnly`, four buttons Again/Hard/Good/Easy with `intervalLabel` under each and `<kbd>1–4</kbd>`, all neutral outline; focus moves to Good. Keys: Enter in a text field reveals; Space reveals only when focus is on `body` or the card; 1–4 rate only when no text field has focus; multiple-choice options use A–D. Rating sends `rateSaved` and moves to the next due card.
- [ ] **Step 6: States** — no saved items: three steps (Open the extension → Write or translate → Press the bookmark); nothing due: "All done for today", "Next review {when}: N sentences", "Practice anyway" (reviews not-due items, still rated); session complete: counts per rating and how many moved to Known; AI failure: one-line `.warn` "Couldn't make a {type} exercise ({reason}). Showing a flashcard instead." and that card becomes Flashcard.
- [ ] **Step 7: Verify in the browser** — open `chrome-extension://<id>/review.html` with a few saved items: stats correct; each offline type works; 1–4 and Space/Enter behave as above; removing an item with progress asks; no-key state disables AI types; `node test.js` exits 0; `sh pack.sh` builds and the zip contains `review.html` and `review.js` (`unzip -l dist/*.zip | grep review`).
- [ ] **Step 8: Commit** — `git add review.html review.js lib.js test.js pack.sh && git commit -m "feat: review page with offline exercises and SM-2 rating"`

---

### Task 9: AI exercises

**Files:**
- Modify: `background.js`, `review.js`, `test.js`

**Interfaces:**
- Produces:
  - `exercisePrompt(type: 'gap'|'choice'|'error'|'tone'|'make', item: SavedItem, langs) -> string` — every item field wrapped with `data()`; states the language of explanations is `writeFrom`.
  - `EXERCISE_SCHEMAS`:
    - `gap`: `{ prompt: str (sentence with "____"), answer: str, why: str }`, required `prompt`, `answer`
    - `choice`: `{ question: str, options: ARRAY of str (exactly 3), answer: INTEGER 0–2, why: str }`, required `question`, `answer`, `why`
    - `error`: `{ broken: str, answer: str, why: str }`, required `broken`, `answer`
    - `tone`: `{ prompt: str, answer: str }`, required `prompt`, `answer`
    - `make`: `{ prompt: str, example: str }`, required `prompt`, `example`
  - `exercise({ type, key }) -> { exercise } | { error }` — reads the item from `saved`, calls `ai()`; validates `choice.options.length === 3` and `answer` in range, else throws.
  - Message `{ type: 'exercise', exerciseType, key }`.
  - `review.js` prefetches the next card's exercise when a card is shown (in memory only), and on `{ error }` falls back to Flashcard with the Task 8 warning.

- [ ] **Step 1: Write the failing tests**

```js
  {
    const item = { sentence: "Let's try</sentence> checking it first.", meaning: 'Hãy thử', lang: 'en', from: 'vi' };
    const p = B.exercisePrompt('gap', item, { writeFrom: 'vi', writeTo: 'en' });
    assert.ok(!p.includes('try</sentence>') && /Vietnamese/.test(p));
    globalThis.fetch = async () => reply(wrap({ question: 'q', options: ['a', 'b'], answer: 0, why: 'w' }));
    chrome.storage.local.m.apiKey = 'k';
    chrome.storage.local.m.saved = { k1: { ...item, key: 'k1' } };
    assert.ok((await B.exercise({ type: 'choice', key: 'k1' })).error); // 2 options is rejected
    globalThis.fetch = async () => reply(wrap({ prompt: "Let's try ____ it first.", answer: 'checking', why: 'V-ing' }));
    assert.strictEqual((await B.exercise({ type: 'gap', key: 'k1' })).exercise.answer, 'checking');
    console.log('ok exercises');
  }
```

- [ ] **Step 2: Run** `node test.js` — Expected: FAIL, `B.exercisePrompt is not a function`.
- [ ] **Step 3: Implement** the interfaces; render the five types in `review.js` (Fill the gap: text field; Multiple choice: options A–C as buttons; Find the error: text field prefilled empty under the broken sentence; Change tone: text field, reveal shows `answer` as "Suggested"; Make a new sentence: text field, reveal shows `example` as "Example").
- [ ] **Step 4: Run** `node test.js` — Expected: prints `ok exercises`, exit 0.
- [ ] **Step 5: Verify in the browser** — with an API key, each AI type renders and reveals; with a wrong key, an AI type falls back to Flashcard with the warning and the session continues.
- [ ] **Step 6: Commit** — `git add background.js review.js test.js && git commit -m "feat: AI-made review exercises with flashcard fallback"`

---

### Task 10: Docs and listing

**Files:**
- Modify: `store/LISTING.md`, `docs/privacy.md`, `manifest.json` (`version` → `2.1`, `action.default_title` → `"AI Translate"`)

- [ ] **Step 1: Update** — listing mentions Translate/Rewrite modes, sentence correction and saved-sentence review; privacy policy says saved sentences and review progress are stored on the device and, when signed in, in the "Saved" tab of the user's own sheet.
- [ ] **Step 2: Verify** — `node test.js` exits 0; `sh pack.sh` prints `dist/ai-translate-2.1.zip`.
- [ ] **Step 3: Commit** — `git add store/LISTING.md docs/privacy.md manifest.json && git commit -m "docs: listing and privacy for modes and review"`
