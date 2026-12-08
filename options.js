const $ = id => document.getElementById(id);
// A success message clears itself after a moment; any newer message cancels that.
const fade = (status, ok) => { clearTimeout(status.fade); if (ok) status.fade = setTimeout(() => { status.textContent = ''; }, 1000); };
loadFonts();
$('version').textContent = `AI Translate v${chrome.runtime.getManifest().version}`;

// options.html#rewrite (or #translate, #key, #sync) shows only that part, as the popup opens it from a button; no hash shows all.
const showPart = () => {
  const part = location.hash.slice(1);
  document.querySelectorAll('[data-part]').forEach(s => { s.hidden = !!part && s.dataset.part !== part; });
};
addEventListener('hashchange', showPart);
showPart();

// One form per provider key. Save checks the key first: a key the provider rejects is never stored; one that can't be
// checked right now still is.
function keyForm({ form, input, eye: eyeSlot, status, save, storeKey, provider }) {
  const say = (text, tone = 'ok') => {
    status.textContent = text;
    status.className = tone === 'ok' ? 'sub' : tone; // .good / .warn / .bad boxes from tokens.css
    status.setAttribute('role', tone === 'warn' || tone === 'bad' ? 'alert' : 'status');
    fade(status, tone === 'good');
  };
  const eye = iconButton('eye', 'Show key', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eyeOff' : 'eye'));
    eye.title = show ? 'Hide key' : 'Show key';
    eye.setAttribute('aria-label', eye.title);
  });
  eyeSlot.append(eye);
  // A stored key is locked behind an Edit button; with no key (or while editing) the field is open and the button saves.
  let saved = '', editing = false;
  const mode = () => {
    const locked = !!saved && !editing;
    input.readOnly = locked;
    save.textContent = locked ? 'Edit' : 'Save';
    save.classList.toggle('m', !locked); // Edit is a secondary button
    save.disabled = !locked && !saved && !input.value.trim();
  };
  const show = () => chrome.storage.local.get(storeKey).then(o => { input.value = saved = o[storeKey] || ''; editing = false; mode(); });
  show();
  input.oninput = () => { say(''); mode(); }; // an old verdict no longer matches what is typed
  form.onsubmit = async e => {
    e.preventDefault();
    if (input.readOnly) {
      editing = true;
      mode();
      return input.select();
    }
    const key = input.value.trim();
    if (!key) {
      await chrome.storage.local.remove(storeKey);
      saved = '';
      editing = false;
      mode();
      return say('Key removed. Models that need it are skipped.');
    }
    save.disabled = true;
    say('Checking key…');
    const r = await chrome.runtime.sendMessage({ type: 'checkKey', key, provider });
    save.disabled = false;
    if (r.error?.kind === 'badkey') return say('This key isn\'t valid, so it wasn\'t saved. Check it and try again.', 'bad');
    await chrome.storage.local.set({ [storeKey]: key });
    saved = key;
    editing = false;
    mode();
    if (r.ok) say('Saved. Key works ✓', 'good');
    else if (r.error.kind === 'quota') say('Saved. The key is valid but out of free quota for now.', 'warn');
    else say('Saved, but the key couldn\'t be checked right now (network or service error).', 'warn');
  };
  return c => { if (c[storeKey] && document.activeElement !== input) show(); }; // don't overwrite what is being typed
}
const keyShows = [
  keyForm({ form: $('keyForm'), input: $('key'), eye: $('eye'), status: $('status'), save: $('save'), storeKey: 'apiKey', provider: 'gemini' }),
  keyForm({ form: $('groqForm'), input: $('groqKey'), eye: $('groqEye'), status: $('groqStatus'), save: $('groqSave'), storeKey: 'groqKey', provider: 'groq' }),
];


// Languages: two pairs (selection, rewrite), each saved on change; a pair of the same language is never stored.
for (const k of LANG_KEYS) $(k).append(...(k === 'translateFrom' ? [el('option', { value: 'auto' }, 'Auto-detect')] : []),
  ...LANGS.map(([code, name]) => el('option', { value: code }, name)));
const showLangs = () => getLangs().then(langs => { for (const k of LANG_KEYS) $(k).value = langs[k]; });
showLangs();
function langPair(fromId, toId, statusId) {
  const from = $(fromId), to = $(toId), status = $(statusId);
  const save = async () => {
    const same = sameLang(from.value, to.value);
    fade(status, false);
    [from, to].forEach(s => s.setAttribute('aria-invalid', same));
    status.className = 'small status';
    void status.offsetWidth; // restart the .good pop when saving again
    status.className = same ? 'small status bad' : 'small status good';
    status.setAttribute('role', same ? 'alert' : 'status');
    if (same) return void (status.textContent = 'Pick two different languages.');
    await chrome.storage.local.set({ [fromId]: from.value, [toId]: to.value });
    status.textContent = 'Saved.';
    fade(status, true);
  };
  from.onchange = to.onchange = save;
  return save;
}
const saveTranslate = langPair('translateFrom', 'translateTo', 'translateStatus');
// 'Auto-detect' cannot be a target, so the new target is the fallback language instead.
$('trSwap').append(iconButton('swap', 'Swap languages', () => {
  const from = $('translateFrom').value, to = $('translateTo').value;
  $('translateFrom').value = to;
  $('translateTo').value = from === 'auto' ? backLang({ translateFrom: from, translateTo: to }, navigator.language) : from;
  saveTranslate();
}));
const saveWrite = langPair('writeFrom', 'writeTo', 'writeStatus');
$('swap').append(iconButton('swap', 'Swap languages', () => {
  [$('writeFrom').value, $('writeTo').value] = [$('writeTo').value, $('writeFrom').value];
  saveWrite();
}));

// Settings can arrive from the Google sheet (another device) while this page is open.
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  keyShows.forEach(f => f(c));
  if (LANG_KEYS.some(k => c[k])) showLangs();
});

mountSync($('syncPanel'));
