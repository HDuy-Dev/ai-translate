// Selection bubble. Every API call happens in the service worker.
const host = document.createElement('div');
const root = host.attachShadow({ mode: 'closed' }); // shadow DOM keeps page CSS out
const sheet = el('link', { rel: 'stylesheet' });
const style = el('style');
style.textContent = `.card{position:absolute;z-index:2147483647;display:flex;flex-direction:column;
  width:min(320px,calc(100vw - 16px));max-height:min(420px,80vh);box-shadow:0 8px 24px rgba(0,0,0,.16),0 1px 3px rgba(0,0,0,.12)}
.body{overflow:auto;padding:12px 14px 10px;min-height:0}
.foot{display:flex;justify-content:space-between;align-items:center;padding:4px 8px 4px 14px;border-top:1px solid var(--line)}
.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}`;
const body = el('div', { class: 'body' });
const toggle = el('button', { type: 'button', class: 'sw', role: 'switch', 'aria-checked': 'false' }, '✨ Theo ngữ cảnh', el('span', { class: 'tr' }));
const gear = iconButton('settings', 'Cài đặt', () => send({ type: 'openOptions' }).catch(showFailure));
const box = el('div', { class: 'card', role: 'dialog', 'aria-label': 'Bản dịch' }, body, el('div', { class: 'foot' }, toggle, gear));

let selected = null; // { text, context, title, rect } in page coordinates
let seq = 0;
let mode = 'direct';
let consent = false;
let downInside = false;

const send = message => chrome.runtime.sendMessage(message);

function place() {
  if (!selected || !host.isConnected) return;
  const { rect } = selected;
  const pos = placeBox(
    { left: rect.left - scrollX, top: rect.top - scrollY, bottom: rect.bottom - scrollY },
    { w: box.offsetWidth, h: box.offsetHeight },
    { w: document.documentElement.clientWidth, h: innerHeight });
  box.style.left = pos.left + scrollX + 'px';
  box.style.top = pos.top + scrollY + 'px';
}

function show(...nodes) {
  body.replaceChildren(...nodes.filter(Boolean));
  body.scrollTop = 0;
  place();
}

function hide() {
  seq++;
  selected = null;
  stopSpeaking();
  host.remove();
}

const settingsLink = () => el('button', { type: 'button', class: 'link', onclick: () => send({ type: 'openOptions' }) }, 'Mở cài đặt');

function showFailure(error) {
  // An extension reload orphans content scripts already running in open tabs.
  if (!chrome.runtime?.id) return show(el('div', { class: 'warn', role: 'alert' }, 'Tiện ích vừa được cập nhật. Tải lại trang để dùng tiếp.'));
  const needsKey = error.kind === 'nokey' || error.kind === 'badkey';
  show(el('div', { class: 'bad', role: 'alert' }, errorText(error)),
    el('div', { class: 'actions' }, needsKey ? settingsLink() : el('button', { type: 'button', class: 'btn', onclick: run }, 'Thử lại')));
}

function showResult(r) {
  const long = text => text.length > 90;
  const english = () => r.english;
  const controls = () => [speakButton(english, 'Đọc tiếng Anh'), copyButton(english, 'Chép tiếng Anh')];
  const ipa = r.ipa ? el('span', { class: 'ipa' }, r.ipa) : null;
  const nodes = [];
  const sourceText = r.sourceIsVi ? r.translation : r.english;
  const source = el('div', { class: (r.sourceIsVi ? 'sub' : '') + (long(sourceText) ? ' clamp' : '') }, sourceText);
  const more = long(sourceText) && el('button', { type: 'button', class: 'link', onclick: () => {
    more.textContent = source.classList.toggle('clamp') ? 'Xem thêm' : 'Thu gọn';
    place();
  } }, 'Xem thêm');

  if (r.sourceIsVi) {
    nodes.push(source, more || null,
      el('div', { class: 'row' }, el('div', { class: 'grow' }, el('div', { class: 'main', lang: 'en' }, r.english), ipa), ...controls()));
  } else {
    nodes.push(
      el('div', { class: 'row' }, el('div', { class: 'grow', lang: 'en' }, source, more || null, ipa), ...controls()),
      el('div', { class: 'main', lang: 'vi' }, r.translation));
  }
  for (const { pos, terms } of r.dict || []) nodes.push(el('div', { class: 'sub' }, el('span', { class: 'pill' }, pos), terms.join(', ')));
  if (r.note) nodes.push(el('div', { class: 'sub' }, r.note));
  if (r.fallback) {
    const needsKey = r.fallback.kind === 'nokey' || r.fallback.kind === 'badkey';
    nodes.push(el('div', { class: 'warn', role: 'alert' }, 'Chưa dịch theo ngữ cảnh. ' + errorText(r.fallback) + ' ', needsKey && settingsLink()));
  }
  nodes.push(el('div', { class: 'small' }, r.source));
  show(...nodes);
}

const effectiveMode = () => (mode === 'context' && consent ? 'context' : 'direct');

async function run() {
  if (!selected) return;
  const id = ++seq;
  toggle.setAttribute('aria-checked', effectiveMode() === 'context');
  show(el('div', { class: 'sk', style: 'width:40%' }), el('div', { class: 'sk', style: 'width:85%;height:18px' }), el('div', { class: 'sk', style: 'width:60%' }));
  try {
    const { text, context, title } = selected;
    const r = await send({ type: 'translate', text, context, title, mode: effectiveMode() });
    if (id !== seq) return; // stale answer
    if (r.blocked) return show(el('div', { class: 'warn', role: 'alert' },
      r.blocked === 'long' ? 'Đoạn quá dài (tối đa 1000 ký tự).' : errorText({ kind: r.blocked })));
    if (r.error) return showFailure(r.error);
    showResult(r);
  } catch (e) {
    if (id === seq) showFailure({ kind: 'other', message: e.message });
  }
}

function askConsent() {
  seq++;
  const agree = el('button', { type: 'button', class: 'btn m', onclick: async () => {
    consent = true;
    mode = 'context';
    await chrome.storage.local.set({ consent, mode });
    run();
  } }, 'Đồng ý');
  show(
    el('div', {}, 'Gửi đoạn này cho Gemini?'),
    el('p', { class: 'sub' }, 'Đoạn bôi đen và tối đa 600 ký tự mỗi bên sẽ được gửi đi. Gói miễn phí có thể dùng dữ liệu để cải thiện sản phẩm. Bộ lọc không nhận ra tên khách hàng hay nội dung nội bộ, nên đừng bật trên trang có dữ liệu nội bộ.'),
    el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', onclick: run }, 'Huỷ'), agree));
}

toggle.onclick = () => {
  if (effectiveMode() === 'direct' && !consent) return askConsent();
  mode = effectiveMode() === 'context' ? 'direct' : 'context';
  chrome.storage.local.set({ mode }).catch(() => {});
  run();
};

// Text around the selection (its paragraph), trimmed so long pages don't blow up the prompt.
function contextOf(sel, text) {
  let node = sel.getRangeAt(0).commonAncestorContainer;
  if (node.nodeType !== 1) node = node.parentElement;
  const block = node.closest('p,li,td,dd,blockquote,h1,h2,h3,h4,h5,h6,article,section,div') || node;
  const all = (block.innerText || block.textContent || '').replace(/\s+/g, ' ').trim();
  const i = Math.max(0, all.indexOf(text.replace(/\s+/g, ' ')));
  return all.slice(Math.max(0, i - 600), i + text.length + 600);
}

const editable = node => {
  const element = node?.nodeType === 1 ? node : node?.parentElement;
  return !!element && (element.isContentEditable || !!element.closest('input,textarea'));
};

async function open(text, sel) {
  const r = sel.getRangeAt(0).getBoundingClientRect();
  if (!r.width && !r.height) return;
  selected = {
    text, context: contextOf(sel, text), title: document.title,
    rect: { left: r.left + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY },
  };
  const mine = selected;
  try { ({ mode = 'direct', consent = false } = await chrome.storage.local.get(['mode', 'consent'])); }
  catch { /* orphaned script: run() reports it */ }
  if (selected !== mine) return;
  if (!sheet.href) {
    loadFonts();
    sheet.href = chrome.runtime?.getURL('tokens.css') || '';
    sheet.onload = place;
    root.append(sheet, style, box);
  }
  document.documentElement.append(host);
  run();
}

// Keep events inside the bubble so the page (modals, etc.) does not react to them.
host.addEventListener('mousedown', () => { downInside = true; });
for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keyup']) host.addEventListener(type, e => e.stopPropagation());

document.addEventListener('mousedown', e => {
  if (e.target === host) return;
  downInside = false;
  if (selected) hide();
});

document.addEventListener('mouseup', e => {
  if (e.target === host || e.button !== 0) return;
  if (downInside) { downInside = false; return; } // drag that started in the bubble
  const origin = e.composedPath()[0];
  setTimeout(() => { // wait for selection to settle
    const sel = getSelection();
    const text = sel.toString().trim();
    if (!text || !sel.rangeCount || editable(origin) || editable(sel.anchorNode) || editable(document.activeElement)) return;
    open(text, sel);
  });
});

document.addEventListener('keydown', e => { if (e.key === 'Escape' && selected) hide(); });
