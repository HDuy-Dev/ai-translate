# Hover a word in video subtitles (design)

Status: approved.

## Intent
While watching a subtitled video, rest the pointer on a word and see what it means in that sentence, without selecting text. Works on YouTube and on other video sites.

## Goals
- Hover a subtitle word: the video pauses and the existing translation popup shows the in-context meaning.
- Pointer leaves the word and the popup: popup closes, video resumes (only if the hover paused it).
- Same popup features as today (speak, copy, save for review).

## Non-goals
- Videos without subtitles (no speech-to-text).
- Subtitles burned into the picture or drawn on canvas (no text to read).
- Dual subtitles, transcript panel.

## Approaches
1. **Read the subtitle text rendered on screen (chosen).** Smallest, works on any site that draws captions as page text. Context is limited to recent lines.
2. Fetch the full transcript and draw our own captions. Richer context, but relies on a private API per site.
3. Use only HTML5 `<video>` text tracks. Stable, but YouTube and Netflix do not use them.

## Design
- One generic detector, no per-site selector list: after the pointer rests about 300 ms, take the word under it (measuring text rects inside the player, which ignores overlays) if that text sits inside the area of a `<video>`.
- Native `<track>` captions are not page text: for videos that use them, hide the native cues and draw them as text, so the same detector works (borrowed from approach 3).
- Context: the visible caption plus the previous few caption lines seen.
- Reuse `content.js` popup and the existing `translate` message, always in context mode.
- Whole sentence: the word popup has a "Translate sentence" button; the same popup then shows the sentence translation (video stays paused). The sentence is the visible caption plus recent lines back to the last sentence-ending punctuation; without punctuation (auto captions), just the visible caption.
- `background.js` already caches answers per text and context.
- On/off toggle in Options, on by default.

## Calls made without asking
- Delay 300 ms; pause on hover.
- A hover lookup follows the same history rule as a selection lookup.

## Limits to verify while building
- Each target site must be tried by hand; some players may block pointer events or use closed shadow DOM and would need a site-specific fix.

## Testing
Unit tests in `test.js` for word-at-offset and context joining; manual check on YouTube, one `<track>` page and one other site.
