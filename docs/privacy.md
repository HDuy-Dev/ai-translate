# AI Translate — Privacy Policy

_Last updated: December 10, 2026_

AI Translate is a browser extension that translates text you select, translates and rewrites sentences you type,
and helps you review the sentences you save.
It has no servers of its own: the developer never receives, stores or sees your data.

## What is sent, and where

Only when you use a feature, and only to the service that does the work:

| When | What is sent | Sent to |
|---|---|---|
| You select text | The selected text and the target language | Google Translate (`translate.googleapis.com`, `clients5.google.com`) |
| You rest the pointer on a word shown over a video, normally its subtitles (can be turned off in settings) | That word or its sentence, recent subtitle text and the page title (secrets masked first) | Google Gemini or Groq with **your own** API key, otherwise Google Translate |
| You select an English word | That word | Free Dictionary API (`api.dictionaryapi.dev`), for its pronunciation |
| "In context" is on | The selected text, up to 600 characters around it and the page title (anything that looks like a password, key or card number is masked first) | Google Gemini or Groq, with **your own** API key |
| You use Translate in the popup | The text you typed and the target language | Google Translate, or Google Gemini or Groq with **your own** API key when "In context" is on |
| You use Rewrite | The sentence you typed | Google Gemini or Groq, with **your own** API key |
| You start a review with an AI exercise kind | The saved sentences in that session and their meanings, a few per request | Google Gemini or Groq, with **your own** API key |
| You connect Google (optional) | Your rewrite history, saved sentences, review progress and settings, including your API keys | A Google Sheets file in **your own** Google Drive |

These services handle the data under their own privacy policies (Google, Groq, Free Dictionary API).
Text is never sent while you only browse: nothing leaves the page until you select text, rest the pointer on a word shown over a video, press Translate or Rewrite, or start a review with an AI exercise kind.

## What is stored

- On your device (`chrome.storage`): your settings, API keys, recent rewrites, saved sentences, review progress and the Google sign-in token.
- In your Google Drive, only if you connect: a Sheets file named "AI Translate – History" that you own.
  Saved sentences and review progress go in its "Saved" tab.
  The extension asks for the `drive.file` permission, so it can only see files it created, plus your email
  address to show which account is connected. Don't share that file: it holds your API keys.

## What we don't do

- No analytics, tracking, ads or cookies.
- No selling or transfer of your data to anyone. No use of it for any purpose other than the features above.
- Use of information received from Google APIs adheres to the
  [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy),
  including the Limited Use requirements.

## Your control

- Disconnect Google in Settings at any time. This also clears saved sentences and review progress from the device (they stay in the Sheet). To revoke access completely: myaccount.google.com → Security → Third-party apps.
- Delete history entries in the popup (they are deleted from the Sheet too), or delete the Sheets file in Drive.
- Remove saved sentences in the popup or on the review page. In the Sheet their row stays, marked deleted, so your other devices remove them too.
- Uninstalling the extension removes everything stored on your device.

## Contact

Questions: open an issue at https://github.com/HDuy-Dev/ai-translate/issues or email lhduy.dev@gmail.com.
