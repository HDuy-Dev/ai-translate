// Selection bubble. Every API call happens in the service worker.
const host = document.createElement('div');
const root = host.attachShadow({ mode: 'closed' }); // shadow DOM keeps page CSS out
// Page rules like `div{position:relative}` still reach the host itself.
host.style.cssText = 'all:initial!important;position:absolute!important;top:0!important;left:0!important';
const sheet = el('link', { rel: 'stylesheet' });
const style = el('style');
style.textContent = `:where(.card){background:Canvas;color:CanvasText;border:1px solid;border-radius:12px;font:14px/1.5 system-ui}
.card{position:absolute;z-index:2147483647;display:flex;flex-direction:column;
  width:min(320px,calc(100vw - 16px));max-height:min(420px,80vh);box-shadow:var(--shadow-lg)}
.card.wide{width:min(480px,calc(100vw - 16px))}
/* focus ring only for keyboard users: some pages make Chrome show it after a mouse click */
.card:not(.kb) button:focus-visible{box-shadow:none!important}
.body{overflow:auto;padding:8px 14px 10px;min-height:0}
/* top row: language picker, Save in the corner; icons share the footer's right edge */
.top{display:flex;align-items:center;gap:6px;padding:8px 6px 0 14px}
.top .ib{margin-left:auto}
/* text rows: each speaker sits on its text's first line */
.body .row{margin-right:-8px}
.body .src-row .grow{padding-top:6px}
.body .tr-row .main{margin-top:0;padding-top:5px}
.foot{display:flex;justify-content:space-between;align-items:center;padding:4px 6px 4px 14px;border-top:1px solid var(--line)}
.head{display:flex;align-items:center;gap:6px;padding:8px 14px 0}
/* language line: plain text, the target language in the accent colour */
.langbtn{display:inline-flex;align-items:center;gap:2px;min-width:0;max-width:75%;height:28px;padding:0 4px 0 0;border:0;border-radius:4px;background:none;color:var(--sub);font-size:13px;font-weight:400}
.langbtn span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
/* the AI's note: boxed and set apart so it never reads as part of the translation */
.note{margin-top:8px;padding:6px 10px;border-left:2px solid var(--chat);border-radius:0 6px 6px 0;background:var(--ctint);color:var(--sub);font-size:12px;line-height:1.5}
/* subtitle word → its sentence: a quiet accent link, not a full button */
.sentbtn{display:inline-flex;align-items:center;gap:2px;height:28px;margin:6px 0 -4px;padding:0;border:0;background:none;color:var(--chat);font-size:12px;font-weight:600}
.sentbtn svg{width:14px;height:14px}
.sentbtn:hover{text-decoration:underline;text-underline-offset:3px}
.langbtn .to{color:var(--chat);font-weight:600}
.langbtn:hover .to{text-decoration:underline;text-underline-offset:3px}
.sw[aria-checked=true] .tr{background:var(--chat)}
.sw[aria-checked=true] .tr::after{background:#fff}
.langbtn svg{flex:none;width:14px;height:14px;color:var(--sub);transform:rotate(90deg);transition:transform .15s}
.langbtn[aria-expanded=true] svg{transform:rotate(-90deg)}
.lang,.key input{flex:1;min-width:0;height:28px;padding:0 6px;border:1px solid var(--field);border-radius:6px;background:var(--bg);color:var(--text);font:12px var(--sans)}
.lang:focus-visible{outline:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--ring) 50%,transparent);border-color:var(--ring)}
.key{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.key .row{gap:6px}
.key a{color:inherit;font-size:12px}
.lang[aria-invalid=true],.key input[aria-invalid=true]{border-color:var(--bad)}
.key .err{color:var(--bad)}
.main{font-size:15px;margin-top:4px}
.main.sentence{font-size:14px}
.src{white-space:pre-line}
.blk+.blk{margin-top:4px}
.blk.li{position:relative;padding-left:1em}
.blk.li::before{content:'•';position:absolute;left:.15em}`;
const body = el('div', { class: 'body' });
const toggle = el('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': 'false' }, '✨ In context', el('span', { class: 'tr' }));
const gear = iconButton('settings', 'Settings', () => send({ type: 'openOptions' }).catch(showFailure));
// Reading speed, shared with the popup: 1x or 0.75x (speak() reads it from storage).
const speed = el('button', { type: 'button', class: 'ib', title: 'Reading speed' });
const drawSpeed = rate => {
  speed.replaceChildren(icon('volume'), rate + 'x');
  speed.setAttribute('aria-label', `Reading speed ${rate}x`);
};
speed.onclick = async () => {
  const { rate = 1 } = await chrome.storage.local.get('rate');
  const next = rate === 1 ? 0.75 : 1;
  drawSpeed(next);
  save({ rate: next }).catch(() => {});
};
const langOptions = () => LANGS.map(([code, name]) => el('option', { value: code }, name));
const fromSel = el('select', { class: 'lang', 'aria-label': 'Translate from' }, el('option', { value: 'auto' }, 'Auto-detect'), ...langOptions());
const toSel = el('select', { class: 'lang', 'aria-label': 'Translate to' }, ...langOptions());
// Language picker stays folded under the result's language line until that line is clicked.
const head = el('div', { class: 'head', id: 'langs', hidden: '' }, fromSel, el('span', { class: 'small', 'aria-hidden': 'true' }, '→'), toSel);
const topRow = el('div', { class: 'top', hidden: '' });
const box = el('div', { class: 'card', role: 'dialog', 'aria-label': 'Translation' }, topRow, head, body, el('div', { class: 'foot' }, toggle, el('span', {}, speed, gear)));

let selected = null; // { text, context, title, rect } in page coordinates
let seq = 0;
let mode = 'direct';
let downInside = false;

// async: an orphaned script throws synchronously, and callers need a rejection.
const send = async message => chrome.runtime.sendMessage(message);
const save = async values => chrome.storage.local.set(values);

// A fullscreen element is its own coordinate space: page scroll does not apply inside it.
const origin = () => (document.fullscreenElement ? { x: 0, y: 0 } : { x: scrollX, y: scrollY });

function place() {
  if (!selected || !host.isConnected) return;
  const { rect } = selected;
  const o = origin();
  const pos = placeBox(
    { left: rect.left - o.x, top: rect.top - o.y, bottom: rect.bottom - o.y },
    { w: box.offsetWidth, h: box.offsetHeight },
    // clientHeight excludes a horizontal scrollbar, but means the viewport only in standards mode.
    { w: document.documentElement.clientWidth, h: document.compatMode === 'CSS1Compat' ? document.documentElement.clientHeight : innerHeight });
  box.style.left = pos.left + o.x + 'px';
  box.style.top = pos.top + o.y + 'px';
}

// Late web fonts or stylesheet change the size after the first measurement.
new ResizeObserver(() => place()).observe(box);

function show(...nodes) {
  body.replaceChildren(...nodes.filter(Boolean));
  box.classList.toggle('wide', (selected?.text.length || 0) > 90); // long passages get more width, less scrolling
  body.scrollTop = 0;
  place();
}

function hide(reason = 'code') {
  const onClose = selected?.onClose;
  seq++;
  selected = null;
  stopSpeaking();
  host.remove();
  onClose?.(reason);
}

// Same rule as the options page: a key Google rejects is never stored; one that can't be checked right now still is.
function keyForm() {
  const input = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'API key', placeholder: 'Paste your API key' });
  const saveBtn = el('button', { type: 'submit', class: 'btn s m' }, 'Save');
  const note = el('div', { class: 'small', role: 'status' });
  const say = (text, bad = false) => {
    note.textContent = text;
    note.className = bad ? 'small err' : 'small';
    input.setAttribute('aria-invalid', bad);
  };
  input.oninput = () => say(''); // an old verdict no longer matches what is typed
  return el('form', { class: 'key', onsubmit: async e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) return input.focus();
    saveBtn.disabled = true;
    say('Checking key…');
    try {
      const r = await send({ type: 'checkKey', key });
      if (r.error?.kind === 'badkey') {
        say('This key isn\'t valid. Check it and try again.', true);
        return input.focus();
      }
      await save({ apiKey: key });
      run();
    } catch (err) { showFailure({ kind: 'other', message: err.message }); }
    finally { saveBtn.disabled = false; }
  } }, el('div', { class: 'row' }, input, saveBtn), note,
  el('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noreferrer' }, 'Get a free key'));
}

function showFailure(error) {
  // An extension reload orphans content scripts already running in open tabs.
  if (!chrome.runtime?.id) return show(el('div', { class: 'warn', role: 'alert' }, 'The extension was just updated. Reload the page to keep using it.'));
  const needsKey = error.kind === 'nokey' || error.kind === 'badkey';
  show(el('div', { class: 'bad', role: 'alert' }, errorText(error)),
    needsKey ? keyForm() : el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: run }, 'Try again')));
}

// The selected text (in r.from) above, its translation (in r.to) below; each can be read aloud.
// Bookmark for the sentence in writeTo (the translation or the selection), or nothing when neither side is in it.
async function saveFor(source, r) {
  const [{ writeTo }, { saved = {} }] = await Promise.all([getLangs(), chrome.storage.local.get('saved')]);
  const item = studyItem({ type: 'translate', source, result: r }, 'translation', writeTo, Date.now());
  if (!item) return null;
  const old = saved[item.key] && !saved[item.key].deleted ? saved[item.key] : null;
  return saveButton({ saved: !!old, label: item.sentence, onToggle: async () => {
    const { saved: now = {} } = await chrome.storage.local.get('saved');
    const cur = now[item.key] && !now[item.key].deleted ? now[item.key] : null;
    if (cur?.card?.reps > 0 && !confirm('Remove from review? Progress is lost.')) return false;
    const res = await send(cur ? { type: 'removeSaved', key: item.key } : { type: 'saveItem', item });
    return !!res?.ok;
  } });
}

function showResult(r, save) {
  const long = text => text.length > 90;
  const text = selected.text;
  // shortcut: numbered lists also get bullets; read the list's counters if numbers matter.
  const f = formatTranslation(selected.blocks, r.translation);
  const plain = f ? f.text : r.translation;
  const translation = () => plain;
  const ipa = r.ipa ? el('span', { class: 'ipa' }, r.ipa) : null;
  const nodes = [];
  const source = el('div', { class: 'sub src' + (long(text) ? ' clamp' : ''), lang: r.from || '' }, text);
  const more = long(text) && el('button', { type: 'button', class: 'link', onclick: () => {
    more.textContent = source.classList.toggle('clamp') ? 'Show more' : 'Show less';
    place();
  } }, 'Show more');
  nodes.push(
    el('div', { class: 'row src-row' }, el('div', { class: 'grow' }, source, more || null, ipa), speakButton(() => text, 'Read the original aloud', r.from)),
    el('div', { class: 'row tr-row' },
      el('div', { class: 'grow main' + (plain.trim().split(/\s+/).length > 3 ? ' sentence' : ''), lang: r.to },
        ...(f ? f.blocks.map(b => el('div', { class: b.li ? 'blk li' : 'blk' }, ...b.parts.map(([t, bold]) => bold ? el('b', {}, t) : t))) : [plain])),
      copyButton(translation, 'Copy translation'), speakButton(translation, 'Read the translation aloud', r.to)));
  for (const { pos, terms } of r.dict || []) nodes.push(el('div', { class: 'sub' }, el('span', { class: 'pill' }, pos), terms.join(', ')));
  if (r.note) nodes.push(el('div', { class: 'note' }, r.note));
  if (r.fallback) {
    const needsKey = r.fallback.kind === 'nokey' || r.fallback.kind === 'badkey';
    nodes.push(el('div', { class: 'warn', role: 'alert' }, 'Not translated in context. ' + errorText(r.fallback), needsKey && keyForm()));
  }
  // Which languages, and whether the source was detected, so a surprise (text already in the target) is plain to see.
  const pair = `${langName(r.from)} → ${langName(r.to)}`;
  const pairLabel = el('span', {}, `${langName(r.from)} → `, el('b', { class: 'to' }, langName(r.to)));
  // "(detected)" only in the tooltip: the button stays one short line.
  const langLine = el('button', { type: 'button', class: 'langbtn', 'aria-controls': 'langs', 'aria-expanded': !head.hidden,
    title: `Change languages (${r.detected ? langName(r.from) + ' detected' : pair})`,
    onclick: () => {
      head.hidden = !head.hidden;
      langLine.setAttribute('aria-expanded', !head.hidden);
      if (!head.hidden) fromSel.focus();
      place();
    } }, pairLabel, icon('chevron'));
  // Save keeps the original and its meaning together, so it sits on the card, not on one line.
  topRow.replaceChildren(langLine, save || '');
  topRow.hidden = false;
  const { sentence } = selected;
  if (sentence && sentence !== text) nodes.push(el('button', { type: 'button', class: 'sentbtn', onclick: () => {
    Object.assign(selected, { text: sentence, blocks: [{ text: sentence, li: false, bold: [] }] });
    run();
  } }, 'Translate the whole sentence', icon('chevron')));
  show(...nodes);
}

// A popup opened by code may bring its own mode, which never changes the stored one.
const effectiveMode = () => ((selected?.mode || mode) === 'context' ? 'context' : 'direct');

async function run() {
  if (!selected) return;
  const id = ++seq;
  toggle.setAttribute('aria-checked', effectiveMode() === 'context');
  topRow.hidden = true; // the old result's languages and Save until the new one lands
  show(el('div', { class: 'sk', style: 'width:40%' }), el('div', { class: 'sk', style: 'width:85%;height:18px' }), el('div', { class: 'sk', style: 'width:60%' }));
  try {
    const { blocks, context, title } = selected;
    // Plain text only goes out; layout and bold are put back from `blocks` when the answer comes.
    const text = sourceLines(blocks);
    const r = await send({ type: 'translate', text, context, title, mode: effectiveMode() });
    if (id !== seq) return; // stale answer
    if (r.blocked) return show(el('div', { class: 'warn', role: 'alert' },
      r.blocked === 'long' ? 'Text is too long (1000 characters max).' : errorText({ kind: r.blocked })));
    if (r.error) return showFailure(r.error);
    const save = await saveFor(text, r).catch(() => null);
    if (id !== seq) return;
    showResult(r, save);
  } catch (e) {
    if (id === seq) showFailure({ kind: 'other', message: e.message });
  }
}

fromSel.onchange = toSel.onchange = () => {
  const same = sameLang(fromSel.value, toSel.value);
  [fromSel, toSel].forEach(s => s.setAttribute('aria-invalid', same));
  if (same) return show(el('div', { class: 'bad', role: 'alert' }, 'Pick two different languages.'));
  save({ translateFrom: fromSel.value, translateTo: toSel.value }).then(run, () => showFailure({ kind: 'other' }));
};

toggle.onclick = () => {
  const next = effectiveMode() === 'context' ? 'direct' : 'context';
  if (selected?.mode) selected.mode = next;
  else save({ mode: mode = next }).catch(() => {});
  run();
};

// Text around this very selection (not the first matching word), from its paragraph.
function contextOf(sel) {
  const range = sel.getRangeAt(0);
  let node = range.commonAncestorContainer;
  if (node.nodeType !== 1) node = node.parentElement;
  const block = node.closest('p,li,td,dd,blockquote,h1,h2,h3,h4,h5,h6,article,section,div') || node;
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  const after = document.createRange();
  after.selectNodeContents(block);
  after.setStart(range.endContainer, range.endOffset);
  return contextAround(before.toString(), range.toString(), after.toString());
}

// The selection as blocks (paragraph, list item, line after <br>) with their bold phrases, as the page renders them.
function blocksOf(range) {
  const blocks = [];
  let cur = null, last = null, run = false;
  const start = range.commonAncestorContainer;
  const walker = document.createTreeWalker(start.nodeType === 1 ? start : start.parentNode, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const blockOf = e => { while (e.parentElement && /^(inline|contents)/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  for (let n = walker.currentNode; n; n = walker.nextNode()) {
    if (!range.intersectsNode(n)) continue;
    if (n.nodeName === 'BR') { last = null; continue; }
    if (n.nodeType !== 3 || n.parentElement.checkVisibility?.() === false) continue;
    const t = n.data.slice(n === range.startContainer ? range.startOffset : 0, n === range.endContainer ? range.endOffset : undefined).replace(/\s+/g, ' ');
    const blk = blockOf(n.parentElement);
    if (blk !== last) {
      last = blk;
      run = false;
      blocks.push(cur = { text: '', bold: [], li: [blk, blk.parentElement].some(e => e && getComputedStyle(e).display === 'list-item') });
    }
    const bold = +getComputedStyle(n.parentElement).fontWeight >= 600;
    if (t.trim()) {
      if (bold && run) cur.bold[cur.bold.length - 1] += t;
      else if (bold) cur.bold.push(t);
      run = bold;
    } else if (run) cur.bold[cur.bold.length - 1] += t;
    cur.text += t;
  }
  return blocks.map(b => {
    const text = b.text.trim();
    const bold = [...new Set(b.bold.map(s => s.trim()).filter(Boolean))];
    // A wholly bold block (heading) needs no extra line.
    return bold.length === 1 && bold[0] === text ? { text, li: b.li, bold: [], allBold: true } : { text, li: b.li, bold };
  }).filter(b => b.text);
}

const editable = node => {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  return !!element && (element.isContentEditable || !!element.closest('input,textarea'));
};

async function open(text, sel) {
  const r = sel.getRangeAt(0).getBoundingClientRect();
  if (!r.width && !r.height) return;
  const range = sel.getRangeAt(0);
  let blocks = blocksOf(range);
  if (!blocks.length) blocks = [{ text, li: false, bold: [] }];
  openPopup({ text: blocks.map(b => b.text).join('\n'), blocks, context: contextOf(sel), title: document.title, rect: r });
}

// target.rect is in viewport coordinates. Optional: sentence, mode, onClose(reason).
async function openPopup(target) {
  const o = origin();
  const { left, top, bottom } = target.rect;
  selected = { blocks: [{ text: target.text, li: false, bold: [] }], ...target, rect: { left: left + o.x, top: top + o.y, bottom: bottom + o.y } };
  const mine = selected;
  try {
    let rate;
    ({ mode = 'direct', rate = 1 } = await chrome.storage.local.get(['mode', 'rate']));
    drawSpeed(rate);
    ({ translateFrom: fromSel.value, translateTo: toSel.value } = await getLangs());
    [fromSel, toSel].forEach(s => s.setAttribute('aria-invalid', false));
  }
  catch { /* orphaned script: run() reports it */ }
  if (selected !== mine) return;
  head.hidden = true; // each new selection opens folded
  if (!box.isConnected) root.append(sheet, style, box);
  if (!sheet.href && chrome.runtime?.id) { // getURL throws once the extension was reloaded
    loadFonts();
    sheet.href = chrome.runtime.getURL('tokens.css');
  }
  (document.fullscreenElement || document.documentElement).append(host);
  run();
}

// Keep events inside the bubble so the page (modals, etc.) does not react to them.
host.addEventListener('mousedown', () => { downInside = true; });
for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup']) host.addEventListener(type, e => e.stopPropagation());

// Capture on window: pages that stopPropagation() cannot hide these from us.
window.addEventListener('keydown', () => box.classList.add('kb'), true);
window.addEventListener('pointerdown', () => box.classList.remove('kb'), true);
window.addEventListener('mousedown', e => {
  if (e.target === host) return;
  downInside = false;
  if (selected) hide('click');
}, true);

let selectOn = true;
chrome.storage.local.get('selectTranslate').then(o => { selectOn = o.selectTranslate !== false; }).catch(() => {});
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.selectTranslate) selectOn = c.selectTranslate.newValue !== false; });

window.addEventListener('mouseup', e => {
  if (!selectOn || e.target === host || e.button !== 0) return;
  if (downInside) { downInside = false; return; } // drag that started in the bubble
  const origin = e.composedPath()[0];
  setTimeout(() => { // wait for selection to settle
    const sel = getSelection();
    const text = sel.toString().trim();
    if (!text || !sel.rangeCount || editable(origin) || editable(sel.anchorNode) || editable(document.activeElement)) return;
    open(text, sel);
  });
}, true);

window.addEventListener('keydown', e => { if (e.key === 'Escape' && selected) hide('escape'); }, true);
document.addEventListener('fullscreenchange', () => { if (selected) hide(); });
