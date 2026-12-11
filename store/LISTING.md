# Chrome Web Store listing

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Files

| Store item | File |
|---|---|
| Package | `dist/ai-translate-<version>.zip` (run `./pack.sh`) |
| Store icon 128×128 | `icons/icon128.png` |
| Screenshots 1280×800 (up to 5) | In this order: `shot-1-select`, `shot-7-video`, `shot-2-rewrite`, `shot-6-review`, `shot-5-langs` (spares: `shot-3-sync`, `shot-4-free`) |
| Small promo tile 440×280 | `store/tile-small.png` |
| Marquee 1400×560 | `store/tile-marquee.png` |
| Promo video (link YouTube) | `store/promo.mp4` → upload to YouTube (Unlisted is fine), paste the link |
| YouTube thumbnail 1280×720 | `store/yt-thumb.png` (set it as the video's custom thumbnail) |

Rebuild images + video: `cd promo && npm run render` (edit content in `promo/src/scenes/`, preview with `npx remotion studio`).

## Store listing

The store takes the **name** and **summary** from `manifest.json` (`name`, `description`); keep them in step with this file.

**Name (≤75 characters):**
AI Translate: Context Translator, Video Subtitles & Grammar Check

**Summary (≤132 characters):**
Select text or hover a video subtitle to get its real meaning in context. AI fixes your writing too. 249 languages, free.

**Category:** Tools · **Language:** English

**Description:**

```
Stop guessing what words mean. Understand them.

Dictionaries give you a word. AI Translate tells you what it means in that exact sentence, on any website, in any video, in 249 languages. And when it's your turn to write, it makes you sound natural.

★ MEANING IN CONTEXT, NOT A DICTIONARY GUESS
Select any word, idiom or sentence on any page. A clean card shows what it really means where it is.
"Take it with a grain of salt" isn't about salt. AI Translate knows that.
• Short explanation of what it means in this sentence
• IPA pronunciation and read-aloud, at normal or slow speed
• Copy in one click; switch languages right in the card

★ HOVER VIDEO SUBTITLES: PAUSE AND UNDERSTAND
Watching a video with subtitles? Just rest your pointer on a word.
• The video pauses and the meaning appears instantly
• Move away and it plays on, no rewinding needed
• One click to translate the whole sentence
• Works on popular video sites that show subtitles

★ WRITE LIKE A NATIVE
Type what you want to say, in your language, the target language or a mix of both. Get two ready-to-send versions:
• Casual, for chat (Slack, Teams, WhatsApp)
• Polite, for email and work
• Each comes with its meaning in your language, so you know exactly what you're sending
• Messy notes become clear sentences; names, IDs and code stay as you wrote them

★ INSTANT GRAMMAR CHECK
Already wrote it yourself? AI grades your sentence, shows the correction and highlights every mistake. Tap Details to see why and pick up phrases worth remembering.

★ REMEMBER WHAT YOU LEARN
Save any sentence and practise it later with smart spaced repetition: flashcards, listen & write, reorder the words, fill the gap, find the error and more. Each sentence comes back right when you're about to forget it.

★ YOUR HISTORY ON EVERY COMPUTER (optional)
Connect Google and your history, saved sentences and settings live in a Google Sheet in your own Drive. Same data everywhere you sign in.

★ FREE AND PRIVATE
• Quick translation works instantly, no sign-up
• AI features run on your own free AI key (about a minute to set up). Add a backup key and it switches automatically when one is busy
• No servers of our own, no ads, no tracking. Your text only goes to the translation or AI service doing the work

249 languages in any direction: English, Tiếng Việt, 日本語, 한국어, 中文, ไทย, Bahasa Indonesia, हिन्दी, Français, Deutsch, Español, Português, Italiano, Русский, العربية and many more.

Perfect for language learners, students, remote teams and anyone who reads, watches or writes in another language.
```

## YouTube video

**Title (≤100 characters):**
AI Translate for Chrome: Real Meaning in Context, Video Subtitles & Grammar Check (Free)

**Description:**

```
Stop guessing what words mean. AI Translate shows what they really mean, right where you read, watch and write. Free Chrome extension, 249 languages.

🔗 Add to Chrome (free): <Chrome Web Store link>

WHAT YOU'LL SEE
✦ Select to translate: highlight any word, idiom or sentence on any website and get its meaning in that exact sentence, not a dictionary guess. With IPA and read-aloud.
✦ Hover video subtitles: rest your pointer on a subtitle word. The video pauses and the meaning pops up. One click translates the whole sentence.
✦ Write like a native: type in your language (or a mix) and get a casual version for chat and a polite one for email, each with its meaning so you know what you send.
✦ Instant grammar check: see your mistakes highlighted with the corrected sentence.
✦ Remember what you learn: save sentences and practise them with spaced repetition (flashcards, listen & write, fill the gap and more).
✦ Your history on every computer: optional sync to a Google Sheet in your own Drive.

FREE AND PRIVATE
Quick translation works instantly with no sign-up. AI features use your own free AI key. No ads, no tracking, no servers of our own.

249 languages in any direction: English, Tiếng Việt, 日本語, 한국어, 中文, ไทย, Bahasa Indonesia, हिन्दी, Français, Deutsch, Español, Português, Русский, العربية and more.

Privacy policy: https://github.com/HDuy-Dev/ai-translate/blob/main/docs/privacy.md
Feedback & bugs: https://github.com/HDuy-Dev/ai-translate/issues

#ChromeExtension #Translate #LanguageLearning
```

**Tags:** chrome extension, translator, ai translate, translate in context, video subtitles translate, youtube subtitles translator, grammar check, language learning, learn english, ipa pronunciation, spaced repetition, vocabulary

## Privacy practices (tab "Privacy")

**Single purpose:**
Translate text the user selects on web pages and rewrite sentences the user types into another language, and help the user review the sentences they save.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's language choices, API keys, reading speed, recent rewrites, saved sentences and review progress on the device. |
| `identity` | Optional "Sign in with Google" so the user can save history and settings to a Google Sheets file in their own Drive. |
| `alarms` | Retries saving history to the user's Google Sheet every minute when the network or sign-in was unavailable. |
| Host `translate.googleapis.com`, `clients5.google.com` | Translates the text the user selects. |
| Host `generativelanguage.googleapis.com`, `api.groq.com` | Calls Gemini or Groq with the user's own API key for in-context translation, rewriting and review exercises. |
| Host `api.dictionaryapi.dev` | Gets the IPA pronunciation of a selected English word. |
| Host `sheets.googleapis.com`, `www.googleapis.com/drive/*`, `www.googleapis.com/oauth2/*` | Reads and writes the history Sheet the extension created in the user's Drive, and shows which account is connected. |
| Content script on all sites | The translation card must appear on whatever page the user is reading when they select text. It does nothing until the user selects text or rests the pointer on a word shown over a video (its subtitles). |
| Remote code | No. All code is in the package. |

**Data usage — tick:**
- Personally identifiable information: **Yes** (email address of the connected Google account, only to show which account is connected).
- Authentication information: **Yes** (the user's own Gemini/Groq API keys and Google token, stored locally and in the user's own Sheet).
- Website content: **Yes** (text the user selects and up to 600 characters around it, sent to the translation/AI service).
- Everything else: No.
- Tick all three certifications (not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** https://github.com/HDuy-Dev/ai-translate/blob/main/docs/privacy.md

**Support URL:** https://github.com/HDuy-Dev/ai-translate/issues · **Contact email:** lhduy.dev@gmail.com

## To do before Submit

1. **OAuth: the ID changes.** The store assigns a new extension ID (the zip has no `key`). After the first upload:
   - Google Cloud → Clients → the current client → add the redirect URI `https://<new-ID>.chromiumapp.org/`.
   - To keep the local build on the store's ID: Dashboard → Package → *View public key*, paste it into `key` in `manifest.json`.
2. **Google Auth Platform → Audience → Publish app** (in Test users mode, strangers cannot sign in).
   `drive.file` and `email` are non-sensitive scopes, so no security assessment is needed, but Google asks for a
   home page + privacy policy link + verified domain if you put a logo on the consent screen.
3. **Icon:** own artwork (`promo/public/logo.png`), no attribution needed.
4. `manifest.json`: bump `version` on every upload.
5. The video has its own soundtrack (synthesised in `promo/sound.mjs`, no licence needed).
6. One-time 5 USD developer registration fee if the account is not registered yet.
