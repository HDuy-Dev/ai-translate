const $ = id => document.getElementById(id);
loadFonts();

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
    status.className = tone === 'ok' ? 'sub' : tone; // .warn / .bad boxes from tokens.css
    status.setAttribute('role', tone === 'ok' ? 'status' : 'alert');
  };
  const eye = iconButton('eye', 'Show key', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eyeOff' : 'eye'));
    eye.title = show ? 'Hide key' : 'Show key';
    eye.setAttribute('aria-label', eye.title);
  });
  eyeSlot.append(eye);
  const show = () => chrome.storage.local.get(storeKey).then(o => { input.value = o[storeKey] || ''; });
  show();
  input.oninput = () => say(''); // an old verdict no longer matches what is typed
  form.onsubmit = async e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) {
      await chrome.storage.local.remove(storeKey);
      return say('Key removed. Models that need it are skipped.');
    }
    save.disabled = true;
    say('Checking key…');
    const r = await chrome.runtime.sendMessage({ type: 'checkKey', key, provider });
    save.disabled = false;
    if (r.error?.kind === 'badkey') return say('This key isn\'t valid, so it wasn\'t saved. Check it and try again.', 'bad');
    await chrome.storage.local.set({ [storeKey]: key });
    if (r.ok) say('Saved. Key works ✓');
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
    [from, to].forEach(s => s.setAttribute('aria-invalid', same));
    status.className = same ? 'small status bad' : 'small status';
    status.setAttribute('role', same ? 'alert' : 'status');
    if (same) return void (status.textContent = 'Pick two different languages.');
    await chrome.storage.local.set({ [fromId]: from.value, [toId]: to.value });
    status.textContent = 'Saved.';
  };
  from.onchange = to.onchange = save;
  return save;
}
langPair('translateFrom', 'translateTo', 'translateStatus');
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
