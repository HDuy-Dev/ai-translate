const host = document.createElement('div');
const root = host.attachShadow({ mode: 'closed' }); // shadow DOM keeps page CSS out
root.innerHTML = `<style>
  .box{position:absolute;z-index:2147483647;max-width:360px;background:#fff;color:#202124;
    border:1px solid #dadce0;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.18);
    padding:10px 12px;font:14px/1.45 system-ui,sans-serif}
  .main{font-weight:600;font-size:15px}
  .note{color:#3c4043;margin-top:6px}
  .pos{color:#1a73e8;font-size:12px;margin-top:8px;text-transform:capitalize}
  .terms{color:#5f6368}
  .src{color:#9aa0a6;font-size:11px;margin-top:8px}
  .err{color:#d93025}
</style><div class="box" role="tooltip"></div>`;
const box = root.querySelector('.box');
let current = '';

const hide = () => { current = ''; host.remove(); };

function render(res) {
  box.replaceChildren();
  const add = (cls, text) => { const el = document.createElement('div'); el.className = cls; el.textContent = text; box.append(el); };
  if (res.loading) return add('terms', 'Đang dịch…');
  if (res.error) return add('err', 'Lỗi: ' + res.error);
  add('main', res.text);
  if (res.note) add('note', res.note);
  for (const { pos, terms } of res.dict || []) { add('pos', pos); add('terms', terms.join(', ')); }
  if (res.source) add('src', res.source);
}

// Text around the selection (its paragraph), trimmed so long pages don't blow up the prompt.
function contextOf(sel, text) {
  let el = sel.getRangeAt(0).commonAncestorContainer;
  if (el.nodeType !== 1) el = el.parentElement;
  const block = el.closest('p,li,td,dd,blockquote,h1,h2,h3,h4,h5,h6,article,section,div') || el;
  const all = (block.innerText || block.textContent || '').replace(/\s+/g, ' ').trim();
  const i = Math.max(0, all.indexOf(text.replace(/\s+/g, ' ')));
  return all.slice(Math.max(0, i - 600), i + text.length + 600);
}

document.addEventListener('mousedown', e => { if (e.target !== host) hide(); });

document.addEventListener('mouseup', e => {
  if (e.target === host) return;
  setTimeout(async () => { // wait for selection to settle
    const sel = getSelection();
    const text = sel.toString().trim();
    if (!text || text.length > 1000 || !sel.rangeCount) return;
    const r = sel.getRangeAt(0).getBoundingClientRect();
    box.style.left = Math.max(8, r.left + scrollX) + 'px';
    box.style.top = r.bottom + scrollY + 6 + 'px';
    current = text;
    render({ loading: true });
    document.documentElement.append(host);
    let res;
    try { res = await chrome.runtime.sendMessage({ text, context: contextOf(sel, text), title: document.title }); }
    catch (err) { res = { error: err.message }; } // e.g. extension reloaded
    if (current === text) render(res); // ignore stale responses
  });
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
