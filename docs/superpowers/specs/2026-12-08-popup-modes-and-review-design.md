# Popup modes, sentence correction and saved-sentence review: design

## Purpose
Vietnamese learners use the popup while writing English. Today it only rewrites. They also want to translate a sentence without leaving the popup, get their own English sentence corrected, and keep good sentences to learn later, then review them until they stick.

## Goals
- The popup has two modes: **Translate** and **Rewrite**.
- Translate uses the same language pair as select-to-translate (one shared setting).
- Rewrite of a sentence already in the target language gives a correction: Casual and Polite versions, details folded away.
- Any result or history entry with a side in the language being learned can be saved to learn.
- A review page in its own tab: saved list, AI-made exercises of a type the user picks, Anki-style self rating.

## Non-goals
- Automatic grading of answers (the user rates themself).
- Decks, tags or folders for saved sentences.
- Translating the UI into Vietnamese (labels stay English, as shipped).
- Review notifications or reminders.

## Anti-goals
- Review must not depend on Google sign-in or on an API key: without them it still works with the non-AI exercise types.
- Opening the popup must not get slower or taller by default: details stay folded.

## Constraints
- Chrome MV3, plain JavaScript, no build, no libraries (as the current code).
- Popup 560px wide, Chrome caps its height at 600px.
- The service worker makes every API call; pages only display (existing rule).
- History lives in `storage.session`; the Google Sheet is the only durable store. Saved sentences need `storage.local`.

## Approaches (storage of saved sentences and review progress)
1. **(Chosen) A: local first, mirrored to a "Saved" sheet tab.** `storage.local` holds saved sentences with their SM-2 state; a "Saved" tab in the user's sheet holds one row per sentence with an Updated-at column; newer row wins on merge, as the Settings tab already does. Reuses the existing settings sync. Weakness: reviewing the same sentence on two devices at once keeps only the later rating.
2. B: append-only review log tab, schedule replayed from the log. No lost ratings across devices, about twice the code, the tab grows with every review.
3. C: local only. Least code, saved sentences are lost when changing device.

The user chose A.

## Design

### Popup header
- Left: mode switch `Translate | Rewrite` as one segmented frame (user's choice): `--soft` track with a `--line` border, a two-column grid (2px gap, 2px padding) of two equal buttons with icon + label (language / pencil). The selected button paints its own solid fill: `--ink` background with `--bg` text (black on light, white on dark; not `--brand`, which popup.html overrides to blue). There is no separate sliding thumb, so the highlight can never cover the other half; only background and text colour fade (150ms, none under prefers-reduced-motion). The other button keeps `--text` at weight 500 (never `--sub`) and gets an 8% `--text` wash on hover. About 220×36px. Checked in a browser with the real tokens.css in light and dark. Semantics: role=tablist/tab/tabpanel, aria-selected, roving tabindex, Left/Right arrows switch.
  - Switching also swaps the language chip and the textarea hint of that mode.
- Right: language-pair chip (shows the active tab's pair; tooltip and label e.g. "Languages: Vietnamese to English. Open settings"), **Review button: icon + due count only** (user's decision, to fit the 528px header; tooltip and label "Review: 6 sentences due"; count is a neutral pill with `--soft` background, hidden at 0 due; the button itself is hidden while nothing is saved), reading-speed button (kept), cloud, gear.
- The primary Translate/Rewrite button keeps its current blue (`--brand` overridden to `--chat` in popup.html), so it doesn't compete with the dark mode switch (user's decision).
- The popup reopens on the last used tab. Each tab keeps its own draft, result and history.
- Quick clear: the existing × button in the textarea's top-right corner ("Clear and start over") stays, per tab: it clears that tab's draft and result only, cancels a running request, reopens History and puts focus back in the textarea. Shown only when there is text or a result. Low emphasis: small (13px) icon in a muted colour at reduced opacity, no background; full opacity with a light background on hover, focus ring on keyboard focus. The hit area stays 32px.
- Under the textarea: when empty, a one-line hint of what to type ("Type in Vietnamese, English or a mix" / "Type or paste text to translate"); with text, "Enter to send · Shift+Enter new line". The existing `n/500` counter shows once input passes 400 characters and when over the limit.
- States drawn in the final mockup: empty first open (History empty line "Your rewrites will show here."), typing, result, loading, no API key (warning above the textarea with "Add API key", button disabled; Translate tab is not blocked since it falls back to Google), error (inline under the textarea with "Try again", input kept).

### Translate tab
- Pair = `translateFrom/translateTo` (shared with select-to-translate; changing it in either place changes both).
- Result card reuses the selection bubble layout from `ui.js`: translation, speak, copy, save (bookmark). Neutral accent and the target language name as its label (blue and orange stay reserved for Casual and Polite).
- Translations from the popup are recorded in history as a new type `translate` (selections on pages stay unrecorded).
- Engine (my call): the same `mode` setting and the same fallback as selections: AI when a key is set and mode allows it, Google Translate otherwise, so the tab works without a key. There is no page context, so the AI gets the sentence alone.

### Rewrite tab
- Pair = `writeFrom/writeTo` (unchanged).
- The AI decides, in the same single call, whether the input is already in the target language:
  - **All in the source language** (`writeFrom`): two cards Chat / Polite, each with sentence, meaning, speak, copy, save. As today.
  - **In the target language, or a mix of both**: correction mode (user's decision, revised 2026-12-08). The same two cards and labels, Chat · Slack/Teams and Polite · Email/Formal. The user's sentence, minimally corrected (any source-language part put into the target language), goes in the card of its own style: Chat when it is casual or neutral, Polite when it is formal; its changed words are highlighted (green background + underline + sr-only "added:"). The AI writes the other card fresh in its style. When that other version only repeats the corrected one, it is left out and the corrected card says "✓ Already polite" (corrected in Chat) or "✓ Fine for chat too" (corrected in Polite). If nothing was wrong: a green "Your sentence is already correct" pill (check icon) above the cards.
  - A **Details** button (`aria-expanded`, `aria-controls`) under the cards opens: IPA and Vietnamese-style reading inside each card; "You wrote" with removed words struck through (+ sr-only "removed:"); "Why" (short explanation); "Phrases to remember" as chips. Closed by default, every time. Correction mode only (the user asked for just Casual and Polite otherwise), so the schema branches on the mode and normal rewrites keep today's fields.
  - Language of the extra fields (my call): reading, "Why" and meanings are written for a `writeFrom` speaker; "Vietnamese-style reading" generalises to a respelling in `writeFrom`'s script, omitted when the AI has none.
- Loading: both cards as skeletons, button "Rewriting…" disabled. New results are announced via the existing `aria-live` output; a result restored by switching tabs or reopening the popup is not announced again.
- Opening Details scrolls its region into view (`block: 'nearest'`); inside it "You wrote" comes first.
- Changed-word highlight keeps a 2px underline so the meaning survives dark mode, where the green tint is faint.
- History `<details>` closes while a result is showing so the result fits in 600px.

### History rows (per tab)
- Row: sentence, source line, speak, copy, `⋯` menu button (aria-haspopup=menu; menu with roving focus, Esc closes, focus returns to the button).
- Menu items: "Save to learn" / "Unsave", "Delete". Delete keeps the existing inline confirm. Select mode (checkboxes, Delete selected) stays as it is.
- Saved rows show a neutral `.pill` "Saved" with a bookmark icon (not blue, which means casual).

### Saving
- Save buttons: on each result card (visible bookmark toggle, aria-pressed) and in the history `⋯` menu.
- **Studied side (user's decision):** always the text in the language being learned, `writeTo` (e.g. English), whichever direction the entry came from. A Translate result en→vi saves the English source as the sentence and the Vietnamese as its meaning; a translate entry with no `writeTo` side cannot be saved (the button is hidden). The review page shows every saved sentence of the current `writeTo`; the pair label shows that language.
- Saving the same sentence twice keeps one (key: studied sentence + its language).
- A saved item stores: sentence, meaning, source text, pair, kind (casual / polite / translation), phrases and IPA when known, SM-2 state, saved-at, updated-at.
- The menu wording is "Save to learn" / "Remove from review". Removing a sentence that has review progress asks each time ("Remove from review? Progress is lost.").
- The save button's tooltip names the sentence being saved ("Save “I'll send it today” to learn"), since for an en→vi translation it is the source, not the shown text.
- The first save ever shows a one-time inline note "Saved. Review it anytime →" pointing at the Review button.
- History empty lines: "Your translations will show here." / "Your rewrites will show here."

### Cloud panel
- Adds a row "Saved to learn · 24 sentences, 6 due today ↗" that opens the review page (second way in, besides the header button).

### Review page (`review.html`, new tab)
Cartoon look: chunky rounded blocks with a darker bottom ledge, the logo's orange and blue, a speech-bubble mascot. One screen at a time:
- **Start:** mascot greeting ("3 sentences are waiting for you today"), three stats (Due today, Learning, Known), a "Saved sentences · N" button, and a grid of exercise kinds grouped "Works offline" (Flashcard, Translate and type, Reorder words, Listen and write) and "Made by AI · uses your API key" (Fill the gap, Multiple choice, Find the error, Change tone, Make a new sentence). One kind per session, no Mix; the choice is remembered (`storage.local`, default Translate and type). The selected tile shows a tick, not only a colour. Kinds that can't run are disabled with the reason ("Add an API key in settings", "No English voice on this device"). A bottom bar shows the choice and "Start review" ("Practise anyway" when nothing is due).
- **Prep (AI kinds only):** every exercise for the session is asked for at Start, before the first card, 8 sentences per AI call and 2 calls at once (one exercise per sentence, matched by index; a bad or missing one falls back alone), so a session costs a few requests rather than one per sentence; a progress bar and a per-sentence list (Writing… / Ready / Flashcard instead). The lesson starts when all are back; "Start with the N ready" starts early and a card whose exercise is still coming waits for it. Exercises live in memory for the session only; an "Again" card reuses its exercise.
- **Lesson:** full width, no list beside it. Top: end button, progress bar, "i / n". Card: kind label, prompt, answer area, then "Check" (Enter in a text field; Space when no field has focus). An empty answer asks once ("Type your answer, or press Check again to see it").
- **Answer sheet:** green when right or open-ended, orange (never red) when the answer differs, with the typed answer diffed. Then **Again / Hard / Good / Easy** with the next interval and a key chip 1–4 (off while a text field has focus; multiple-choice options use A–C). On reveal, a typed field becomes read-only and focus moves to "Good".
- **Done:** both mascots, "You practised N sentences · M moved to Known", a tally in the four rating colours, the next review date, "Continue" and "Practise more anyway".
- **Saved sentences:** its own screen with Back, filters All / Due today / Known with counts, rows with sentence, meaning, a status pill and a visible `⋯` menu with "Remove from review" (same confirm as the popup).
- Scheduling: SM-2. Interval ≥ 21 days counts as Known. A newly saved sentence is due the same day and counts in "Due today" (user's decision).
- AI failure (quota, network, key, bad output): that card falls back to Flashcard with a one-line notice; the session continues.
- No saved sentences: three short steps (open the extension → write or translate → press the bookmark); no link, a tab cannot reliably open the popup.

### Sync
- New sheet tab "Saved", created like the Settings tab. Columns: Key, Sentence, Meaning, Source, Pair, Kind, Extra (JSON: phrases, IPA), SM-2 (JSON: ease, interval, reps, due), Saved at, Updated at, Deleted.
- Merge per row by Updated at; unsave writes Deleted=true rather than removing the row, so another device learns about it.
- Pushed when saved items change (debounced) and pulled on popup/review page open, as settings are.
- **Disconnect (user's decision):** wipes saved sentences and review progress from the device, like history, so they never reach another Google account. They stay in the sheet; reconnecting the same account brings them back. Before the first sign-in, saved items live only on the device and are pushed into the first sheet connected. The disconnect confirmation text mentions saved sentences.

## Left to the builder
- Exact prompt and JSON schema changes for correction mode and for each AI exercise type.
- SM-2 constants and the "Again" relearning step.
- Word-level diff algorithm for highlights and typed answers.
- Exact layout widths of the review page and its responsive behaviour.
- Test coverage in `test.js` for SM-2, merge and diff.
