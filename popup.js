// Draws from chrome.storage.session so closing the popup loses nothing.
const $ = id => document.getElementById(id);
const input = $('input');
const session = chrome.storage.session;
// Two tabs, each with its own draft and job state (session[slot]); only rewrites have history.
const TABS = {
  rewrite: { slot: 'rewrite', draft: 'draft', msg: 'rewrite', max: 500, button: 'Rewrite', busy: 'Rewriting…', label: 'Sentence to rewrite',
    placeholder: 'Type a sentence…', empty: 'Your rewrites will show here.', part: 'rewrite' },
  translate: { slot: 'translate', draft: 'translateDraft', msg: 'translateText', max: 1000, button: 'Translate', busy: 'Translating…', label: 'Text to translate',
    placeholder: 'Type or paste text…', part: 'translate' },
};
let tab = 'rewrite';
const T = () => TABS[tab];
const states = {}; // storage.session.rewrite / .translate
const drafts = {};
let state; // states[tab]
let history = [];
let saved = {}; // storage.local.saved, tombstones included
let rate = 1;
let hasAI = false; // an AI key is set
let drawnDone = 0;
let detailsFor = 0; // requestId whose Details is open; closed again for every new result
let staleTimer;
let langs = { writeFrom: 'vi', writeTo: 'en', translateFrom: 'auto', translateTo: 'vi' };

const live = key => saved[key] && !saved[key].deleted ? saved[key] : null;
const short = code => code === 'auto' ? 'Auto' : code.split('-')[0].toUpperCase();
const nameOf = code => code === 'auto' ? 'Auto' : langName(code);

// A redraw replaces the nodes, so focus goes back to the same control of the same row or card ([data-key]).
function keepFocus(box, redraw) {
  const a = document.activeElement, part = box.contains(a) && a.closest('[data-key]');
  const at = part && [part.dataset.key, [...part.querySelectorAll('button,input')].indexOf(a)];
  redraw();
  if (at) [...box.querySelectorAll('[data-key]')].find(p => p.dataset.key === at[0])?.querySelectorAll('button,input')[at[1]]?.focus();
}

const modes = modeSwitch([{ id: 'translate', label: 'Translate', icon: 'language' }, { id: 'rewrite', label: 'Rewrite', icon: 'pencil' }], tab, id => {
  tab = id;
  chrome.storage.local.set({ popupTab: id });
  showTab();
});
modes.setAttribute('aria-label', 'Mode');
$('modes').replaceWith(modes);

// Everything that follows the tab: text, labels, result, history.
function showTab() {
  state = states[T().slot];
  input.value = drafts[T().draft] || '';
  input.setAttribute('aria-label', T().label);
  input.placeholder = T().placeholder;
  $('home').setAttribute('aria-label', T().button);
  $('hist').hidden = tab === 'translate';
  $('hist').open = state?.status !== 'done';
  clearNotes();
  drawLangs();
  draw(true);
  drawHistory();
  drawKeyNotice();
}

// The chip and hint follow the active tab's languages: translateFrom → translateTo, or writeFrom → writeTo.
function drawLangs() {
  const [from, to] = tab === 'translate' ? [langs.translateFrom, langs.translateTo] : [langs.writeFrom, langs.writeTo];
  $('pair').replaceChildren(el('span', { class: 'bub' }, short(from)), el('span', { class: 'to-arrow', 'aria-hidden': 'true' }, '→'),
    el('span', { class: 'bub to' }, short(to)));
  $('pair').title = `Languages: ${nameOf(from)} to ${nameOf(to)}. Open settings`;
  $('pair').setAttribute('aria-label', $('pair').title);
  $('pair').hidden = tab === 'translate'; // the translate tab has its own language bar
  $('langbar').hidden = tab !== 'translate';
  $('trFrom').value = langs.translateFrom;
  $('trTo').value = langs.translateTo;
  drawReview();
  drawControls();
}
const loadLangs = async () => { langs = await getLangs(); drawLangs(); draw(true); drawHistory(); };

// Review button: shown once anything in writeTo is saved; the pill counts what is due today.
function drawReview() {
  const mine = Object.values(saved).filter(x => !x.deleted && sameLang(x.lang, langs.writeTo));
  const due = mine.filter(x => x.card && isDue(x.card, Date.now())).length;
  const label = `Review: ${due} sentence${due === 1 ? '' : 's'} due`;
  $('review').hidden = !mine.length;
  $('review').replaceChildren(icon('cards'), ...(due ? [el('span', { class: 'n' }, due)] : []));
  $('review').title = label;
  $('review').setAttribute('aria-label', label);
}
const openReview = () => chrome.tabs.create({ url: 'review.html' });
$('review').onclick = openReview;

// Settings open inside the popup: options.html in an iframe in place of the main view, sized to its content.
// part: show only that section (options.html#rewrite); '' shows them all.
const PART_TITLES = { '': 'Settings', rewrite: 'Rewrite settings', translate: 'Translate settings', key: 'API key' };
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
  $('title').textContent = PART_TITLES[part];
  $('title').hidden = !open; // the title stands in for the mode switch while settings are open
  modes.hidden = open;
  $('gear').hidden = !open; // while settings are open, a close button stands in for the ⋯ menu
  $('tools').hidden = open;
  if (!open) input.focus();
}
const settingsButton = () => el('button', { type: 'button', class: 'link', onclick: () => openSettings(true, 'key') }, 'Add API key');

const clearButton = iconButton('x', 'Clear and start over', async () => {
  input.value = drafts[T().draft] = '';
  await session.remove([T().draft, T().slot]); // also makes a running request discard its answer
  state = states[T().slot] = undefined;
  $('hist').open = true;
  clearNotes();
  draw();
  input.focus();
});
$('clear').append(clearButton);
$('gear').append(iconButton('x', 'Close settings', () => { openSettings(false); toolsButton.focus(); }));
// Rarely used header controls live in one ⋯ menu; their labels are redrawn as state changes.
// Speed row: clicking a segment picks it; clicking elsewhere on the row (or Enter) switches to the other speed.
const tools = menuButton('More', [
  { label: '', icon: 'volume', keepOpen: true, onSelect: e => {
    const picked = e.target.closest('[data-rate]');
    rate = picked ? +picked.dataset.rate : rate === 1 ? 0.75 : 1;
    chrome.storage.local.set({ rate });
    drawSpeed();
  } },
  { label: '', icon: 'cloudOff', onSelect: () => toggleSync() },
  { label: 'Settings', icon: 'settings', onSelect: () => openSettings(true) },
]);
const toolsButton = tools.querySelector('.ib');
const [speedItem, syncItem] = tools.querySelectorAll('[role=menuitem]');
$('tools').append(tools);

// #saveNote: the remove ask and save errors; #saveStatus (an empty live region in the page): the first-save note.
let answer; // resolves the open remove ask, if any
function clearNotes() {
  answer?.(false, false);
  $('saveNote').replaceChildren();
  $('saveStatus').replaceChildren();
}
// Asks inline (a native confirm() can close the popup); true for Remove. Focus goes back where it was.
function askRemove() {
  answer?.(false, false); // a second ask replaces the first, which counts as Cancel
  const back = document.activeElement;
  return new Promise(resolve => {
    answer = (ok, refocus = true) => {
      answer = null;
      $('saveNote').replaceChildren();
      if (refocus) back?.focus();
      resolve(ok);
    };
    const cancel = el('button', { type: 'button', class: 'btn s', onclick: () => answer(false) }, 'Cancel');
    $('saveNote').replaceChildren(el('div', { class: 'warn notice ask', role: 'alert',
      onkeydown: e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); answer(false); } } },
      el('span', {}, 'Remove from review? Progress is lost.'),
      el('button', { type: 'button', class: 'btn s danger', onclick: () => answer(true) }, 'Remove'), cancel));
    cancel.focus();
  });
}
// Removes every live one of the study items, or saves the first when none is live; true when it worked (saveButton flips only then).
async function toggleSave(...items) {
  const old = items.filter(it => live(it.key));
  if (old.some(it => live(it.key).card?.reps > 0) && !(await askRemove())) return false;
  const rs = await Promise.all(old.length ? old.map(it => chrome.runtime.sendMessage({ type: 'removeSaved', key: it.key }))
    : [chrome.runtime.sendMessage({ type: 'saveItem', item: items[0] })]);
  const ok = rs.every(r => r?.ok);
  answer?.(false); // an ask opened meanwhile would hang if its note were overwritten
  if (!ok) $('saveNote').replaceChildren(el('p', { class: 'bad', role: 'alert' }, `Couldn't ${old.length ? 'remove' : 'save'}. Try again.`));
  else {
    $('saveNote').replaceChildren(); // an earlier "Couldn't save" no longer holds
    if (!old.length) firstSave();
  }
  return ok;
}
// Once ever: say where saved sentences go.
async function firstSave() {
  const { firstSaveShown } = await chrome.storage.local.get('firstSaveShown');
  if (firstSaveShown) return;
  chrome.storage.local.set({ firstSaveShown: true });
  $('saveStatus').replaceChildren(el('p', { class: 'good' }, 'Saved. Review it anytime',
    el('button', { type: 'button', class: 'link', onclick: openReview }, 'Open review →')));
}
// The card's save button, or nothing when the entry has no writeTo side.
function cardSave(entry, kind) {
  const item = studyItem(entry, kind, langs.writeTo, Date.now());
  return item && saveButton({ saved: !!live(item.key), label: item.sentence, onToggle: () => toggleSave(item) });
}

// note: shown before the level pill (a correction's "Already polite").
function card(kind, cls, title, level, version, sentence = codeText(version.text), note = null) {
  const r = state.result, text = () => version.text;
  const entry = { type: 'rewrite', source: state.input, result: r };
  const ipa = version.ipa;
  return el('section', { class: 'result ' + cls, 'data-key': kind },
    el('div', { class: 'head' }, el('span', {}, title), el('span', { class: 'meta' }, note, el('span', { class: 'pill' }, level))),
    el('div', { class: 'row' },
      el('div', { class: 'grow en', lang: r.to }, sentence),
      speakButton(text, 'Read aloud: ' + title, r.to), copyButton(text, 'Copy: ' + title), cardSave(entry, kind)),
    ipa && el('div', { class: r.kind === 'correction' ? 'ex ipa' : 'ipa' }, ipa),
    el('div', { class: 'sub vi', lang: r.from }, codeText(version.meaning)));
}

// Rewrite: Chat and Polite. A correction (missing kind = older entries = rewrite) keeps both cards: the user's sentence,
// corrected and highlighted, sits in the card of its own style and the AI writes the other; Show details adds IPA (a plain rewrite shows it right away),
// You wrote, Why and Phrases to remember.
function rewriteCards() {
  const r = state.result, correction = r.kind === 'correction', fix = fixedSlot(r), shown = shownSlots(r);
  // the other card left out because it only repeated the corrected one: say so, or it looks missing
  const note = correction && shown.length < 2 && el('span', { class: 'polite-ok' }, icon('check'), toneNote(r));
  const out = [
    correction && r.correct === true && el('p', { class: 'good' }, icon('check'), 'Your sentence is already correct'),
    ...[['chat', 'Chat · Slack/Teams', 'A1'], ['polite', 'Polite · Email/Formal', 'A2/B1']].filter(([k]) => shown.includes(k))
      .map(([k, title, level]) => k === fix ? card(k, k, title, level, r[k], fixedText(state.input, r[k].text), note) : card(k, k, title, level, r[k])),
  ];
  if (!correction) return out.filter(Boolean);
  const open = detailsFor === state.requestId;
  const label = on => [on ? 'Hide details' : 'Show details', icon('chevron')];
  const button = el('button', { type: 'button', class: 'btn s', 'aria-expanded': open, 'aria-controls': 'why', onclick: () => {
    const on = $('output').classList.toggle('open');
    detailsFor = on ? state.requestId : 0;
    button.setAttribute('aria-expanded', on);
    button.replaceChildren(...label(on));
    if (on) $('why').scrollIntoView({ block: 'nearest' });
  } }, ...label(open));
  return [...out.filter(Boolean), el('div', { id: 'details', 'data-key': 'details' }, button),
    fixDetails(state.input, r, { id: 'why', class: 'ex' })];
}

// Translate: one neutral card named after the target language.
function translateCard() {
  const r = state.result, text = () => r.translation, title = langName(r.to);
  return el('section', { class: 'result tr', 'data-key': 'translation' },
    el('div', { class: 'head' }, el('span', {}, title)),
    r.corrected && el('p', { class: 'sub meant' }, 'Did you mean: ', el('b', { lang: r.from }, r.corrected)),
    r.fallback && el('p', { class: 'sub meant', role: 'alert' }, 'Translated by Google, not AI. ' + errorText(r.fallback) + ' ',
      ['nokey', 'badkey'].includes(r.fallback.kind) && settingsButton()),
    el('div', { class: 'row' },
      el('div', { class: 'grow en', lang: r.to }, r.translation),
      speakButton(text, 'Read aloud: ' + title, r.to), copyButton(text, 'Copy: ' + title),
      cardSave({ type: 'translate', source: state.input, result: r }, 'translation')),
    hasAI && r.via !== 'AI' && !r.fallback && el('div', { class: 'bar', style: 'margin:6px 0 0' }, el('button', { type: 'button', class: 'btn s',
      onclick: () => chrome.runtime.sendMessage({ type: 'translateText', input: state.input, ai: true }) }, icon('sparkle'), 'Better with AI')));
}

function failure(error) {
  const needsKey = error.kind === 'nokey' || error.kind === 'badkey';
  const text = error.kind === 'long' ? `Too long (${T().max} characters max).` : errorText(error);
  return el('div', { class: 'bad notice', role: 'alert' }, text + ' ',
    needsKey ? settingsButton() : canRetry(error.kind) && el('button', { type: 'button', class: 'link', onclick: submit }, 'Try again'));
}

const isBusy = () => state?.status === 'loading' && !isStale(state, Date.now());

function drawControls() {
  const length = input.value.length, max = T().max;
  const over = length > max;
  const [f, t] = [langs.writeFrom, langs.writeTo].map(c => langName(c));
  $('hint').textContent = input.value ? 'Enter to send · Shift+Enter new line'
    : tab === 'rewrite' ? `Type in ${f}, ${t} or a mix` : 'Type or paste text to translate';
  // 'Auto' names what the last translation of this very text detected.
  const r = tab === 'translate' && state?.status === 'done' && state.input === input.value.trim() ? state.result : null;
  $('trFrom').options[0].textContent = r?.detected && r.from ? `${langName(r.from)} · detected` : 'Detect language';
  $('count').hidden = length < 400;
  $('count').textContent = `${length}/${max}${over ? ' · Too long' : ''}`;
  $('count').classList.toggle('over', over);
  $('go').textContent = isBusy() ? T().busy : T().button;
  $('go').disabled = over || !input.value.trim() || isBusy();
  clearButton.hidden = !input.value && !state;
  $('output').classList.toggle('old', state?.status === 'done' && input.value.trim() !== state.input);
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 2 + 'px';
}

// quiet: a restored result (tab switch, reopen, saved/language change) is redrawn without being announced again.
function draw(quiet = false) {
  const output = $('output');
  clearTimeout(staleTimer);
  if (quiet) output.setAttribute('aria-live', 'off');
  keepFocus(output, () => {
    output.classList.toggle('open', !!state && detailsFor === state.requestId);
    if (!state) output.replaceChildren();
    else if (isBusy()) {
      output.replaceChildren(...(tab === 'rewrite' ? ['85%', '60%'] : ['85%']).map(width => el('div', { class: 'result' },
        el('div', { class: 'sk', style: 'width:' + width }), el('div', { class: 'sk', style: 'width:70%' }))));
      staleTimer = setTimeout(draw, state.startedAt + 30100 - Date.now());
    } else if (state.status === 'done') {
      output.replaceChildren(...(tab === 'rewrite' ? rewriteCards() : [translateCard()]));
      if (drawnDone !== state.requestId) output.firstChild.scrollIntoView({ block: 'nearest' });
      drawnDone = state.requestId;
    } else {
      output.replaceChildren(failure(state.status === 'loading' ? { kind: 'timeout' } : state.error));
    }
  });
  if (quiet) setTimeout(() => output.setAttribute('aria-live', 'polite'), 100); // after the accessibility tree has taken the change
  drawControls();
}

function submit() {
  const text = input.value.trim();
  if (!text || text.length > T().max) return;
  $('go').disabled = true;
  chrome.runtime.sendMessage({ type: T().msg, input: text });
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
$('more').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full') });

let sheetLoading = 0; // session.sheetLoading: start time of a sheet read in the background, 0 when none

const currentList = () => (FULL ? mergeHistory(history, sheetItems) : history).filter(x => x.type === tab);

function drawHistory() {
  keepFocus($('history'), () => drawRows());
}
function drawRows() {
  const list = currentList();
  drawTools(list);
  const loading = Date.now() - sheetLoading < 30000;
  $('loading').hidden = !loading;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  page = Math.min(page, pages - 1);
  $('pager').hidden = !FULL || pages < 2;
  $('more').hidden = FULL || !list.length;
  $('pageNo').textContent = `Page ${page + 1} / ${pages}`;
  $('prev').disabled = page === 0;
  $('next').disabled = page === pages - 1;
  if (!list.length) return $('history').replaceChildren(...(loading
    ? [1, 2, 3].map(() => el('div', { class: 'item sk', 'aria-hidden': 'true' })) // placeholders until the rows arrive
    : [el('p', { class: 'sub empty' }, T().empty)]));
  const unfolded = new Set([...$('history').querySelectorAll('.item.full')].map(row => row.dataset.key));
  $('history').replaceChildren(...list.slice(page * PAGE, (page + 1) * PAGE)
    .map(item => {
      const key = historyKey(item);
      // a rewrite has two versions: either one saved shows the pill, Remove takes every saved one, Save takes chat
      const studies = (item.type === 'rewrite' ? ['chat', 'polite'] : ['translation'])
        .map(kind => studyItem(item, kind, langs.writeTo, Date.now())).filter(Boolean);
      const row = historyRow(item, selecting
        ? { pick: { checked: selected.has(key), onCheck: on => { on ? selected.add(key) : selected.delete(key); drawTools(); } } }
        : { onDelete: () => remove([key]), saved: studies.some(s => live(s.key)), onSave: studies.length ? () => toggleSave(...studies) : null });
      row.dataset.key = key;
      if (unfolded.has(key)) row.querySelector('.open').click();
      return row;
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
  speedItem.replaceChildren(icon('volume'), 'Reading speed', el('span', { class: 'seg', 'aria-hidden': 'true' },
    ...[1, 0.75].map(r => el('span', { class: r === rate ? 'on' : '', 'data-rate': r }, `${r}×`))));
  speedItem.setAttribute('aria-label', `Reading speed: ${rate}x. Press to change.`);
}

// Sync state shows in the menu item; a dot on ⋯ only when something needs attention (rows waiting).
mountSync($('syncPanel'), (sheet, waiting) => {
  const label = waiting ? `${waiting} not synced` : sheet ? 'On' : 'Off';
  $('tools').className = waiting ? 'wait' : '';
  syncItem.replaceChildren(icon(sheet ? 'cloud' : 'cloudOff'), 'Google sync', el('span', { class: 'hint' }, label));
  toolsButton.setAttribute('aria-label', `More. Google sync: ${label}`);
  toolsButton.title = 'More';
});
function toggleSync(open = $('syncWrap').hidden) {
  $('syncWrap').hidden = !open;
}
$('syncClose').append(iconButton('x', 'Close sync', () => { toggleSync(false); toolsButton.focus(); }));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('syncWrap').hidden) { toggleSync(false); toolsButton.focus(); }
  else if (!$('settings').hidden) { e.preventDefault(); openSettings(false); } // keep the popup open
});

async function drawKeyNotice() {
  const { apiKey, groqKey } = await chrome.storage.local.get(['apiKey', 'groqKey']);
  const had = hasAI;
  hasAI = !!(apiKey || groqKey);
  if (had !== hasAI && state?.status === 'done' && tab === 'translate') draw(); // show or hide "Better with AI"
  $('nokey').hidden = hasAI || tab !== 'rewrite'; // Translate falls back to Google without a key
  $('nokey').replaceChildren(errorText({ kind: 'nokey' }) + ' ', settingsButton());
}

$('go').onclick = submit;
$('pair').onclick = () => openSettings(true, T().part);
// Swap the translate languages; a shown translation becomes the new input and is translated back.
// 'Auto' has nothing to swap to, so it takes the language the last result was in (or the fallback one).
const swapButton = iconButton('swap', 'Swap languages', async () => {
  const r = state?.status === 'done' && tab === 'translate' ? state.result : null;
  const from = r?.from || (langs.translateFrom === 'auto' ? backLang(langs, navigator.language) : langs.translateFrom);
  await chrome.storage.local.set({ translateFrom: r?.to || langs.translateTo, translateTo: from });
  if (!r) return;
  input.value = r.translation;
  input.oninput();
  submit();
});
$('swap').replaceWith(swapButton);
$('trFrom').append(el('option', { value: 'auto' }, 'Detect language'), ...LANGS.map(([c]) => el('option', { value: c }, langName(c))));
$('trTo').append(...LANGS.map(([c]) => el('option', { value: c }, langName(c))));
// Picking a language applies at once; picking the other side's language swaps the two, as nothing translates into itself.
const pickLang = async (key, other, value) => {
  const shown = state?.status === 'done' && state.input === input.value.trim();
  const old = langs[key] === 'auto' ? backLang(langs, navigator.language) : langs[key];
  await chrome.storage.local.set({ [key]: value, ...(sameLang(value, langs[other]) && { [other]: old }) });
  if (shown) submit();
};
$('trFrom').onchange = e => pickLang('translateFrom', 'translateTo', e.target.value);
$('trTo').onchange = e => pickLang('translateTo', 'translateFrom', e.target.value);
// Enter sends, Shift+Enter breaks the line; isComposing keeps Vietnamese IME input safe.
input.onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$('go').disabled) submit(); }
};
input.oninput = () => {
  drafts[T().draft] = input.value;
  session.set({ [T().draft]: input.value });
  drawControls();
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.sheet && FULL) {
    // connected, disconnected (which wipes the history) or a new sheet: what the tab holds from the old one is stale
    if (!changes.sheet.newValue) { sheetItems = []; drawHistory(); }
    loadSheet();
  }
  if (area === 'local' && LANG_KEYS.some(k => changes[k])) loadLangs();
  if (area === 'local' && changes.saved) { saved = changes.saved.newValue || {}; drawReview(); draw(true); drawHistory(); }
  if (area === 'local') return void ((changes.apiKey || changes.groqKey) && drawKeyNotice());
  if (area !== 'session') return;
  for (const slot of ['rewrite', 'translate']) {
    if (!changes[slot]) continue;
    states[slot] = changes[slot].newValue;
    if (slot !== T().slot) continue;
    state = states[slot];
    if (state?.status === 'done' && state.requestId !== drawnDone) $('hist').open = false; // room for the new result
    draw();
  }
  if (changes.history) history = changes.history.newValue || [];
  if (changes.sheetLoading) sheetLoading = changes.sheetLoading.newValue || 0;
  if (changes.history || changes.sheetLoading) drawHistory();
});

(async () => {
  loadFonts();
  const stored = await session.get(['draft', 'translateDraft', 'rewrite', 'translate', 'history', 'sheetLoading']);
  sheetLoading = stored.sheetLoading || 0;
  const local = await chrome.storage.local.get(['rate', 'popupTab', 'saved', 'updatedTo']);
  if (local.updatedTo) { // shown once, on the first open after an update
    $('updated').textContent = `Updated to v${local.updatedTo}`;
    $('updated').hidden = false;
    chrome.storage.local.remove('updatedTo');
    chrome.action.setBadgeText({ text: '' });
  }
  ({ rate = 1, saved = {} } = local);
  if (TABS[local.popupTab]) tab = local.popupTab;
  modes.select(tab);
  Object.assign(states, { rewrite: stored.rewrite, translate: stored.translate });
  Object.assign(drafts, { draft: stored.draft, translateDraft: stored.translateDraft });
  history = stored.history || [];
  drawSpeed();
  langs = await getLangs();
  showTab();
  input.focus();
  if (FULL) loadSheet();
  else chrome.runtime.sendMessage({ type: 'pullSheet' }); // history from other devices; arrives via storage.onChanged
})();
