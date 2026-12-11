# Chrome Web Store listing

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Files

| Store item | File |
|---|---|
| Package | `dist/ai-translate-<version>.zip` (run `./pack.sh`) |
| Store icon 128×128 | `icons/icon128.png` |
| Screenshots 1280×800 (up to 5; pick the best 5 of 6) | Suggested order: `shot-1-select`, `shot-5-langs`, `shot-2-rewrite`, `shot-6-review`, `shot-3-sync`, `shot-4-free` |
| Small promo tile 440×280 | `store/tile-small.png` |
| Marquee 1400×560 | `store/tile-marquee.png` |
| Promo video (link YouTube) | `store/promo.mp4` → upload to YouTube (Unlisted is fine), paste the link |

Rebuild images + video: `cd promo && npm run render` (edit content in `promo/src/scenes/`, preview with `npx remotion studio`).

## Store listing

**Name:** AI Translate

**Summary (≤132 characters):**
AI translates and checks your writing in 249 languages: meaning in context, corrections, and review of what you save.

**Category:** Tools · **Language:** English

**Description:**

```
Reading in another language and stuck on a phrase? Writing a message and not sure it sounds right? AI Translate uses AI to translate what you read and to check and correct what you write, in 249 languages and in any direction, right where you are.

SELECT TO TRANSLATE
• Select any word, phrase or sentence on any page and a small card shows the translation, into any of 249 languages.
• Turn on "In context" and AI translates it for you and explains what it means in this sentence, not just the dictionary meaning.
• IPA pronunciation and read-aloud for words and phrases, at the speed you choose.
• Copy with one click. Pick your languages right in the card.

TRANSLATE OR REWRITE FROM THE TOOLBAR
• Watching a video with subtitles? Rest the pointer on a word to see what it means in that sentence, or translate the whole sentence.
• The toolbar popup has two modes. Translate uses the same languages as select-to-translate.
• Rewrite: write in any of the 249 languages, the target language or a mix of both, and rewrite into any other.
• Get two versions: a casual one for chat (Slack, Teams) and a polite one for email.
• Each version comes with its meaning in your language, so you know exactly what you're sending.
• AI checks your writing: already wrote it in the target language? It grades your sentence and shows the correction with your mistakes highlighted. Details adds why, phrases to remember and the IPA.
• Rewrites are kept in history; translations are not.

SAVE AND REVIEW
• Save any result or history entry to learn it.
• The review page lists your saved sentences and practises them: flashcards, translate & type, reorder the words, listen & write.
• With your AI key, more exercises: fill the gap, multiple choice, find the error, change the tone, make a new sentence.
• Rate yourself Again, Hard, Good or Easy, and each sentence comes back when it is due (spaced repetition).

YOUR HISTORY, IN YOUR GOOGLE DRIVE (optional)
• Connect Google and your history, saved sentences and settings are saved to a Google Sheets file in your own Drive.
• Same history and settings on every computer you use.
• Delete entries from the popup and they are removed from the Sheet too.

FREE AND PRIVATE
• Quick translation works instantly, no key needed.
• For AI features, add a free Gemini key (Google AI Studio) and/or a free Groq key. If one is busy or out of quota, the other is used automatically.
• No servers of our own, no tracking, no ads. Your text only goes to the translation/AI service doing the work.

249 languages (everything Google Translate offers), including English, Tiếng Việt, 日本語, 한국어, 中文 (简体/繁體), ไทย, Bahasa Indonesia, हिन्दी, Français, Deutsch, Español, Português, Italiano, Русский, العربية.
```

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
