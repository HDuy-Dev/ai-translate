// Draws from chrome.storage.session so closing the popup loses nothing.
const $ = id => document.getElementById(id);
const input = $('input');
const session = chrome.storage.session;
let state; // storage.session.rewrite
let history = [];
let rate = 1;
let drawnDone = 0;
let staleTimer;
let langs = { writeFrom: 'vi', writeTo: 'en' };

const short = code => code.split('-')[0].toUpperCase();
// Title, placeholder and the VI → EN chip follow the rewrite languages (not the selection ones).
function drawLangs() {
  const [f, t] = [langs.writeFrom, langs.writeTo].map(c => langName(c));
  if ($('settings').hidden) document.querySelector('h1').textContent = 'Rewrite into ' + t;
  input.placeholder = `Type in ${f}, ${t} or a mix…`;
  $('pair').replaceChildren(el('span', { class: 'bub' }, short(langs.writeFrom)), el('span', { class: 'to-arrow', 'aria-hidden': 'true' }, '→'),
    el('span', { class: 'bub to' }, short(langs.writeTo)));
  $('pair').title = `Writing in ${f}, rewriting into ${t}. Click to change`;
  $('pair').setAttribute('aria-label', $('pair').title);
}
const loadLangs = async () => { langs = await getLangs(); drawLangs(); draw(); };

// Settings open inside the popup: options.html in an iframe in place of the main view, sized to its content.
// part: show only that section (options.html#rewrite); '' shows them all.
const PART_TITLES = { '': 'Settings', rewrite: 'Rewrite settings', key: 'API key' };
function openSettings(open = $('settings').hidden, part = '') {
  const frame = $('settings');
  if (!frame.src) {
    frame.onload = () => new ResizeObserver(() => { frame.style.height = frame.contentDocument.documentElement.scrollHeight + 'px'; })
      .observe(frame.contentDocument.body);
    frame.src = 'options.html#' + part;
  } else if (open) frame.contentWindow.location.hash = part; // same page, only the visible part changes
  frame.hidden = !open;
  $('home').hidden = open;
  if (open) toggleSync(false);
  if (open) document.querySelector('h1').textContent = PART_TITLES[part];
  else drawLangs();
  const gear = $('gear').firstChild; // becomes the close button while settings are open
  gear.replaceChildren(icon(open ? 'x' : 'settings'));
  gear.title = open ? 'Close settings' : 'Settings';
  gear.setAttribute('aria-label', gear.title);
  if (!open) input.focus();
}
const settingsButton = () => el('button', { type: 'button', class: 'link', onclick: () => openSettings(true, 'key') }, 'Add API key');

const clearButton = iconButton('x', 'Clear and start over', async () => {
  input.value = '';
  await session.remove(['draft', 'rewrite']); // also makes a running request discard its answer
  state = undefined;
  draw();
  input.focus();
});
$('clear').append(clearButton);
$('gear').append(iconButton('settings', 'Settings', () => openSettings())); // all settings; while any are open it is the close button

function card(cls, title, level, version) {
  const text = () => version.text;
  return el('section', { class: 'result ' + cls },
    el('div', { class: 'head' }, el('span', {}, title), el('span', { class: 'pill' }, level)),
    el('div', { class: 'row' },
      el('div', { class: 'grow en', lang: state.result.to }, version.text),
      speakButton(text, 'Read aloud: ' + title, state.result.to), copyButton(text, 'Copy: ' + title)),
    el('div', { class: 'sub vi', lang: state.result.from }, version.meaning));
}

function failure(error) {
  const needsKey = error.kind === 'nokey' || error.kind === 'badkey';
  const text = error.kind === 'long' ? 'Too long (500 characters max).' : errorText(error);
  return el('div', { class: 'bad notice', role: 'alert' }, text + ' ',
    needsKey ? settingsButton() : canRetry(error.kind) && el('button', { type: 'button', class: 'link', onclick: submit }, 'Try again'));
}

const isBusy = () => state?.status === 'loading' && !isStale(state, Date.now());

function drawControls() {
  const length = input.value.length;
  const over = length > 500;
  $('count').textContent = `${length}/500${over ? ' · Too long' : ''}`;
  $('count').classList.toggle('over', over);
  $('go').disabled = over || !input.value.trim() || isBusy();
  clearButton.hidden = !input.value && !state;
  $('output').classList.toggle('old', state?.status === 'done' && input.value.trim() !== state.input);
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 2 + 'px';
}

function draw() {
  const output = $('output');
  clearTimeout(staleTimer);
  if (!state) output.replaceChildren();
  else if (isBusy()) {
    output.replaceChildren(...['85%', '60%'].map(width => el('div', { class: 'result' },
      el('div', { class: 'sk', style: 'width:' + width }), el('div', { class: 'sk', style: 'width:70%' }))));
    staleTimer = setTimeout(draw, state.startedAt + 30100 - Date.now());
  } else if (state.status === 'done') {
    output.replaceChildren(card('chat', 'Chat · Slack/Teams', 'A1', state.result.chat),
      ...(state.result.polite ? [card('polite', 'Polite · Email/Formal', 'A2/B1', state.result.polite)] : []));
    if (drawnDone !== state.requestId) output.firstChild.scrollIntoView({ block: 'nearest' });
    drawnDone = state.requestId;
  } else {
    output.replaceChildren(failure(state.status === 'loading' ? { kind: 'timeout' } : state.error));
  }
  drawControls();
}

function submit() {
  const text = input.value.trim();
  if (!text || text.length > 500) return;
  $('go').disabled = true;
  chrome.runtime.sendMessage({ type: 'rewrite', input: text });
}

// Delete: a trash button on each entry, or "Select" to tick several (or all).
// Both ask right where the click was: the entry itself, or the select bar.
let selecting = false;
const selected = new Set(); // historyKey of ticked entries
let asking = false; // the select bar is asking "Delete N entries?"
let deleting = false;
const selectButton = el('button', { type: 'button', class: 'btn', onclick: e => {
  e.preventDefault(); // inside <summary>: don't fold the list
  selecting = !selecting;
  selected.clear();
  asking = false;
  $('delNote').replaceChildren();
  drawHistory();
} });
$('wipe').append(selectButton);

// Sends the delete; true when done. A failure is shown under the bar and nothing is removed.
async function remove(keys) {
  $('delNote').replaceChildren();
  const r = await chrome.runtime.sendMessage({ type: 'deleteHistory', keys });
  if (r.error) {
    $('delNote').replaceChildren(el('p', { class: 'bad', role: 'alert' }, 'Couldn\'t delete. ' + (syncErrorText(r.error.message) || 'Try again.')));
    return false;
  }
  const gone = new Set(keys);
  sheetItems = sheetItems.filter(x => !gone.has(historyKey(x)));
  keys.forEach(k => selected.delete(k));
  if (!selected.size) selecting = false;
  $('delNote').replaceChildren(el('p', { class: 'sr', role: 'status' }, `Deleted ${keys.length} entries.`)); // for screen readers only
  drawHistory();
  return true;
}

// The select bar; drawn alone when a box is ticked, so the list keeps focus and unfolded rows.
function drawTools(list = currentList()) {
  selectButton.hidden = !list.length;
  selectButton.textContent = selecting ? 'Done' : 'Select';
  const bar = $('selbar');
  bar.hidden = !selecting || !list.length;
  bar.classList.toggle('asking', asking);
  if (!selecting) return;
  if (asking) {
    const cancel = el('button', { type: 'button', class: 'btn s', onclick: () => { asking = false; drawTools(); bar.querySelector('.danger')?.focus(); } }, 'Cancel');
    const yes = el('button', { type: 'button', class: 'btn s danger', onclick: async () => {
      deleting = true;
      drawTools();
      const ok = await remove([...selected]);
      deleting = false;
      asking = !ok && asking;
      drawTools();
    } }, deleting ? 'Deleting…' : 'Delete');
    yes.disabled = cancel.disabled = deleting;
    bar.onkeydown = e => { if (e.key === 'Escape' && !deleting) cancel.click(); };
    bar.replaceChildren(el('span', { class: 'ask' }, `Delete ${selected.size} selected entries?`), el('span', { class: 'bar' }, yes, cancel));
    if (!deleting) cancel.focus();
    return;
  }
  bar.onkeydown = null;
  const all = el('input', { type: 'checkbox', onchange: e => {
    selected.clear();
    if (e.target.checked) list.forEach(x => selected.add(historyKey(x)));
    drawHistory();
  } });
  all.checked = list.length > 0 && selected.size === list.length;
  all.indeterminate = selected.size > 0 && !all.checked;
  const del = el('button', { type: 'button', class: 'btn s danger', onclick: () => { asking = true; drawTools(); } }, icon('trash'), `Delete (${selected.size})`);
  del.disabled = !selected.size;
  bar.replaceChildren(el('label', {}, all, `Select all (${list.length})`), del);
}

// The popup shows the latest 10 and a link to itself in a tab (popup.html?full), where history is the whole sheet, 20 a page.
const FULL = location.search === '?full';
const PAGE = FULL ? 20 : 10;
let sheetItems = []; // full mode: every sheet row, merged with the live session history when drawn
let page = 0;
document.body.classList.toggle('full', FULL);
$('more').hidden = FULL;
$('more').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full') });

let sheetLoading = 0; // session.sheetLoading: start time of a sheet read in the background, 0 when none

const currentList = () => FULL ? mergeHistory(history, sheetItems) : history;

function drawHistory() {
  const list = currentList();
  drawTools(list);
  const loading = Date.now() - sheetLoading < 30000;
  $('loading').hidden = !loading;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  page = Math.min(page, pages - 1);
  $('pager').hidden = !FULL || pages < 2;
  $('pageNo').textContent = `Trang ${page + 1} / ${pages}`;
  $('prev').disabled = page === 0;
  $('next').disabled = page === pages - 1;
  if (!list.length) return $('history').replaceChildren(...(loading
    ? [1, 2, 3].map(() => el('div', { class: 'item sk', 'aria-hidden': 'true' })) // placeholders until the rows arrive
    : [el('p', { class: 'sub empty' }, FULL ? 'No history yet' : 'Nothing in this session yet')]));
  $('history').replaceChildren(...list.slice(page * PAGE, (page + 1) * PAGE)
    .map(item => {
      const key = historyKey(item);
      return historyRow(item, selecting
        ? { pick: { checked: selected.has(key), onCheck: on => { on ? selected.add(key) : selected.delete(key); drawTools(); } } }
        : { onDelete: () => remove([key]) });
    }));
}
const turn = step => { page += step; drawHistory(); $('history').scrollIntoView({ block: 'start' }); };
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);

// Full mode: read the whole sheet.
async function loadSheet() {
  const r = await chrome.runtime.sendMessage({ type: 'fullHistory' });
  sheetItems = r.items || [];
  $('sheetNote').replaceChildren(r.error
    ? el('p', { class: 'bad', role: 'alert' }, (syncErrorText(r.error.message) || 'Couldn\'t read the Google Sheet.') + ' Showing history from this device.')
    : r.connected ? '' : el('p', { class: 'sub' }, 'Not synced with Google: only this session\'s history.'));
  drawHistory();
}

function drawSpeed() {
  $('speed').replaceChildren(icon('volume'), rate + 'x');
  $('speed').setAttribute('aria-label', `Reading speed ${rate}x`);
}

// Cloud button in the header: blue = history syncs to the user's Google Sheet, grey = not connected, orange = rows waiting.
mountSync($('syncPanel'), (sheet, waiting) => {
  const label = waiting ? `${waiting} entries not synced` : sheet ? 'Synced with Google' : 'Not synced';
  $('cloud').className = 'ib' + (waiting ? ' wait' : sheet ? ' on' : '');
  $('cloud').replaceChildren(icon(sheet ? 'cloud' : 'cloudOff'));
  $('cloud').title = label;
  $('cloud').setAttribute('aria-label', label);
});
function toggleSync(open = $('syncWrap').hidden) {
  $('syncWrap').hidden = !open;
  $('cloud').setAttribute('aria-expanded', open);
}
$('cloud').onclick = () => toggleSync();
$('syncClose').append(iconButton('x', 'Close sync', () => { toggleSync(false); $('cloud').focus(); }));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('syncWrap').hidden) { toggleSync(false); $('cloud').focus(); }
  else if (!$('settings').hidden) { e.preventDefault(); openSettings(false); } // keep the popup open
});

async function drawKeyNotice() {
  const { apiKey, groqKey } = await chrome.storage.local.get(['apiKey', 'groqKey']);
  $('nokey').hidden = !!(apiKey || groqKey);
  $('nokey').replaceChildren(errorText({ kind: 'nokey' }) + ' ', settingsButton());
}

$('speed').onclick = () => {
  rate = rate === 1 ? 0.75 : 1;
  chrome.storage.local.set({ rate });
  drawSpeed();
};
$('go').onclick = submit;
$('pair').onclick = () => openSettings(true, 'rewrite');
// Enter sends, Shift+Enter breaks the line; isComposing keeps Vietnamese IME input safe.
input.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$('go').disabled) submit(); }
};
input.oninput = () => {
  session.set({ draft: input.value });
  drawControls();
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.sheet && FULL) {
    // connected, disconnected (which wipes the history) or a new sheet: what the tab holds from the old one is stale
    if (!changes.sheet.newValue) { sheetItems = []; drawHistory(); }
    loadSheet();
  }
  if (area === 'local' && (changes.writeFrom || changes.writeTo)) loadLangs();
  if (area === 'local') return void ((changes.apiKey || changes.groqKey) && drawKeyNotice());
  if (area !== 'session') return;
  if (changes.rewrite) { state = changes.rewrite.newValue; draw(); }
  if (changes.history) history = changes.history.newValue || [];
  if (changes.sheetLoading) sheetLoading = changes.sheetLoading.newValue || 0;
  if (changes.history || changes.sheetLoading) drawHistory();
});

(async () => {
  loadFonts();
  const stored = await session.get(['draft', 'rewrite', 'history', 'sheetLoading']);
  sheetLoading = stored.sheetLoading || 0;
  ({ rate = 1 } = await chrome.storage.local.get('rate'));
  state = stored.rewrite;
  history = stored.history || [];
  input.value = stored.draft || '';
  drawSpeed();
  await loadLangs();
  drawHistory();
  drawKeyNotice();
  input.focus();
  if (FULL) loadSheet();
  else chrome.runtime.sendMessage({ type: 'pullSheet' }); // history from other devices; arrives via storage.onChanged
})();
