# Saving history to Google Sheets (one Sheet per user, in their own Drive)

User: **Settings → Sign in with Google → pick an account → Allow**.
The extension creates the Sheet "AI Translate – History" in their Drive and adds one row per new history entry.
Scopes: `drive.file` (only sees files the extension created) and `email` (to show which account is connected).

Sign-in uses `chrome.identity.launchWebAuthFlow`, so it works on Chrome, Brave, Edge, Arc…

## One-time setup (developer)

1. `manifest.json` has a `key`, so the extension ID is fixed: `njoecjgpcpnoikaokklkkpkdclhlfanj`.
2. Google Cloud, in one project:
   - Enable the **Google Sheets API** and the **Google Drive API** (Drive is used to find the old file again on reconnect).
   - **Google Auth Platform → Data Access**: add the scopes `.../auth/drive.file` and `email`.
   - **Audience**: add Test users (or Publish app to open it to everyone).
   - **Clients → Create client → Web application**,
     *Authorized redirect URIs*: `https://njoecjgpcpnoikaokklkkpkdclhlfanj.chromiumapp.org/`
3. Paste the Client ID into `CLIENT_ID` in `background.js`.

## Notes
- A token lives ~1 hour; the extension renews it without opening a window. If renewal fails (signed out of Google…),
  rows wait in the queue and Settings shows a **Sign in again** button; at most 500 rows are kept.
  Queued rows are resent every minute (`chrome.alarms`), and the UI says why (offline or sign-in needed).
- File deleted for good: the next send finds or creates a new file and carries on.
- Signing in again with a different Google account is refused; disconnect first to switch accounts.
- Connect: finds the file the extension created (by the tag `appProperties.aiTranslate = history2`); if there is none, creates
  **AI Translate – History** with a header row. Old-format files (tag `history`, Vietnamese column names) are no longer used.
- Disconnect: only forgets the token on this device, does not revoke access (so the file is found again next time). To remove
  access completely: myaccount.google.com → Security → Third-party apps.
- Two-way: on connect and when the popup opens (at most once a minute), rows in the Sheet are pulled into the popup history,
  including those from other devices.
- Delete: the trash button on each entry, or **Select** → tick several / **Select all** → **Delete**; always asks for
  confirmation right where you clicked (in the entry, or in the selection bar).
  The entry is removed from the session, the queue and the Sheet (every matching row). If the Sheet delete fails (offline…),
  nothing is deleted, so the entry does not come back on the next pull.
- History is per mode: the **Rewrite** tab shows `rewrite` entries, the **Translate** tab `translate` entries.
  The popup shows only the 10 latest entries of the open tab; **See all history** opens the popup itself in a tab (`popup.html?full`):
  rewriting still works, and the history is the whole Sheet + the current session, 20 entries per page.
- Columns of the `History` tab (names always in English, one entry per row):
  Time, Type (`rewrite`/`translate`/`select`), Source, Source language, Target language, Result, Result meaning, Polite result, Polite meaning, Kind (`correction` when the rewrite corrected a sentence already in the target language, else empty), Details (a correction's why, phrases, which version holds the corrected sentence (fixed: chat or polite), IPA and reading as JSON, else empty).
  Languages are codes (`vi`, `en`, `zh-CN`…). Rewrites, translations made in the popup and selections translated on pages are saved (a selection as a `translate` row).
  `select` rows only remain from older versions and are hidden.
  Rewrite entries: Source language is "Write in", Result/Polite result are the rewritten sentences, the Meaning columns are the
  meaning in the input language.
  Translate entries (and old `select` rows): Source language is the chosen or detected language, Result is the translation;
  the Meaning and Polite columns stay empty.
- The Sheet is the extension's database: the `History` tab (history, as above) and the `Settings` tab
  (columns `Key | Value | Updated at`, one setting per row): `apiKey`, `translateFrom`, `translateTo`, `writeFrom`, `writeTo`, `mode`, `rate`.
  - Synced on connect, when the popup opens and right after a setting changes; on network errors it retries every minute (`settingsDirty`).
  - Per key, the later edit wins (`settingsTime` on the device, `Updated at` in the Sheet). A value never edited on the device
    yields to the Sheet's, so a newly signed-in device gets every setting. Clearing a setting writes `''` to the Sheet.
  - The API key is stored as plain text in the Sheet (the user chose this): do not share the file.
  - Files created before the `Settings` tab existed get it added (and their first tab renamed to `History`) on the first sync.
- The `Saved` tab holds the sentences saved to learn, one per row:
  `Key | Sentence | Meaning | Source | Language | From | Kind | Extra | Card | Saved at | Updated at | Deleted`.
  Key is the normalised sentence + language; Language is the learned language, From the meaning's language; Kind is `chat`,
  `polite` or `translation`; Extra (IPA, reading, phrases) and Card (review progress) are JSON.
  - Synced on connect, when the popup opens, 2s after a save, removal or rating, and every minute after a failed push (`savedDirty`).
  - Per key, the newer `Updated at` wins. A removal stays as a tombstone row (`Deleted` = `TRUE`) so it reaches other devices.
    If a key appears twice (a row copied by hand), the newest copy wins. The whole table is rewritten, and rows left below it are blanked.
  - Files without the tab get it on the first sync.
  - Disconnect first sends saved changes not in the Sheet yet, then clears saved sentences and review progress from the device,
    so they never reach another Google account. They stay in the Sheet; reconnecting the same account brings them back.
