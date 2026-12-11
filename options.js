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

// One row per provider: the key shows masked, Add key / Edit opens its form. Save checks the key first: a key the
// provider rejects is never stored; one that can't be checked right now still is.
function keyRow(row, storeKey, provider, onSaved) {
  const q = s => row.querySelector(s);
  const form = q('form'), input = q('input'), status = q('.status'), save = q('.save'), toggle = q('.toggle'), meta = q('.meta');
  const say = (text, tone = 'ok') => {
    status.textContent = text;
    status.className = 'status ' + (tone === 'ok' ? 'sub' : tone); // .good / .warn / .bad boxes from tokens.css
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
  q('.eye').append(eye);
  q('.state').append(icon('check'), 'Connected');
  let saved = '';
  const draw = () => {
    meta.textContent = saved ? saved.slice(0, 4) + '••••••••' + saved.slice(-4) : row.dataset.note;
    meta.classList.toggle('key', !!saved);
    q('.state').hidden = !saved;
    q('.remove').hidden = !saved;
    toggle.hidden = !form.hidden;
    toggle.textContent = saved ? 'Edit' : 'Add key';
    save.disabled = !input.value.trim();
    onSaved();
  };
  const open = () => {
    form.hidden = false;
    input.value = saved;
    say('');
    draw();
    input.focus();
    input.select();
  };
  const close = () => { form.hidden = true; draw(); toggle.focus(); };
  const show = () => chrome.storage.local.get(storeKey).then(o => { saved = o[storeKey] || ''; draw(); });
  show();
  toggle.onclick = open;
  q('.cancel').onclick = () => { say(''); close(); };
  input.oninput = () => { say(''); save.disabled = !input.value.trim(); }; // an old verdict no longer matches what is typed
  input.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  q('.remove').onclick = async () => {
    await chrome.storage.local.remove(storeKey);
    saved = '';
    close();
    say('Key removed. Models that need it are skipped.');
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    save.disabled = true;
    say('Checking key…');
    const r = await chrome.runtime.sendMessage({ type: 'checkKey', key, provider });
    save.disabled = false;
    if (r.error?.kind === 'badkey') return say('This key isn\'t valid, so it wasn\'t saved. Check it and try again.', 'bad');
    await chrome.storage.local.set({ [storeKey]: key });
    saved = key;
    close();
    if (r.ok) say('Saved. Key works ✓', 'good');
    else if (r.error.kind === 'quota') say('Saved. The key is valid but out of free quota for now.', 'warn');
    else say('Saved, but the key couldn\'t be checked right now (network or service error).', 'warn');
  };
  return { has: () => !!saved, open, name: row.querySelector('.name').textContent, changed: c => { if (c[storeKey]) show(); } };
}

// Count and nudge: no key → add one; one key → add the other as a backup (one service alone is often busy).
const drawNudge = () => {
  if (keyRows.length < 2) return; // rows still being made
  const on = keyRows.filter(r => r.has()), off = keyRows.filter(r => !r.has());
  $('nudge').hidden = !off.length;
  if (!off.length) return;
  $('nudgeTitle').textContent = on.length ? 'Add a backup key' : 'Add a free key to use AI';
  $('nudgeText').textContent = on.length
    ? `Keeps AI working when ${on[0].name} is busy.`
    : 'Takes a minute. Without one, only Google Translate works.';
  $('nudgeBtn').textContent = `Add ${off[0].name} key`;
  $('nudgeBtn').onclick = off[0].open;
};
$('nudgeIcon').append(icon('alert'));
const keyRows = [];
keyRows.push(keyRow($('gemini'), 'apiKey', 'gemini', drawNudge), keyRow($('groq'), 'groqKey', 'groq', drawNudge));
drawNudge();
// No key yet: setting one up is the most useful thing on this page, so its panel goes first (only on load, so it never jumps).
chrome.storage.local.get(['apiKey', 'groqKey']).then(o => { if (!o.apiKey && !o.groqKey) $('trTitle').parentElement.before($('keyTitle').closest('section')); });

// Info toggletip: click opens, Esc or a click outside closes, focus goes back to the button.
const tip = $('tip');
const info = iconButton('info', 'About AI models', () => setTip(tip.hidden));
info.setAttribute('aria-controls', 'tip');
info.setAttribute('aria-expanded', 'false');
$('infoSlot').replaceWith(info);
const setTip = open => { tip.hidden = !open; info.setAttribute('aria-expanded', open); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !tip.hidden) { setTip(false); info.focus(); } });
addEventListener('click', e => { if (!tip.hidden && !e.target.closest('.head')) setTip(false); });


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

// History keep-time: 1 to MAX_HISTORY_DAYS days, stored as historyDays (not synced to the sheet).
const daysSel = $('historyDays');
for (let d = 1; d <= MAX_HISTORY_DAYS; d++) daysSel.append(el('option', { value: d }, d === 1 ? '1 day' : `${d} days`));
chrome.storage.local.get('historyDays').then(o => { daysSel.value = historyDays(o.historyDays); });
daysSel.onchange = async () => {
  await chrome.storage.local.set({ historyDays: historyDays(daysSel.value) });
  $('historyStatus').className = 'small status good';
  $('historyStatus').textContent = 'Saved.';
  fade($('historyStatus'), true);
};

for (const key of ['videoHover', 'selectTranslate']) {
  const sw = $(key);
  chrome.storage.local.get(key).then(o => sw.setAttribute('aria-checked', o[key] !== false));
  sw.onclick = () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', on);
    chrome.storage.local.set({ [key]: on });
  };
}

// Settings can arrive from the Google sheet (another device) while this page is open.
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  keyRows.forEach(r => r.changed(c));
  if (LANG_KEYS.some(k => c[k])) showLangs();
});

mountSync($('syncPanel'));
