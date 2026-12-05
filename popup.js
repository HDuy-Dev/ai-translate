// Draws from chrome.storage.session so closing the popup loses nothing.
const $ = id => document.getElementById(id);
const input = $('input');
const session = chrome.storage.session;
let state; // storage.session.rewrite
let history = [];
let rate = 1;
let drawnDone = 0;
let staleTimer;
let toastTimer;

const openSettings = () => chrome.runtime.openOptionsPage();
const settingsButton = () => el('button', { type: 'button', class: 'link', onclick: openSettings }, 'Mở cài đặt');

const clearButton = iconButton('x', 'Xoá, viết câu mới', async () => {
  const saved = { draft: input.value, rewrite: state };
  input.value = '';
  await session.remove(['draft', 'rewrite']); // also makes a running request discard its answer
  state = undefined;
  draw();
  input.focus();
  offerUndo('Đã xoá', async () => {
    input.value = saved.draft;
    await session.set(saved.rewrite ? saved : { draft: saved.draft });
    draw();
  });
});
$('clear').append(clearButton);
$('gear').append(iconButton('settings', 'Cài đặt', openSettings));

function offerUndo(message, undo) {
  const toast = $('toast');
  clearTimeout(toastTimer);
  toast.querySelector('span').textContent = message;
  toast.querySelector('button').onclick = () => { toast.hidden = true; undo(); };
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
}

function card(cls, title, level, version) {
  const english = () => version.en;
  return el('section', { class: 'result ' + cls },
    el('div', { class: 'head' }, el('span', {}, title), el('span', { class: 'pill' }, level)),
    el('div', { class: 'row' },
      el('div', { class: 'grow', lang: 'en' }, el('div', { class: 'en' }, version.en), version.ipa ? el('div', { class: 'ipa' }, version.ipa) : null),
      speakButton(english, 'Đọc câu ' + title), copyButton(english, 'Chép câu ' + title)),
    el('div', { class: 'sub vi' }, version.vi));
}

function failure(error) {
  const needsKey = error.kind === 'nokey' || error.kind === 'badkey';
  const text = error.kind === 'long' ? 'Quá dài (tối đa 500 ký tự).' : errorText(error);
  return el('div', { class: 'bad notice', role: 'alert' }, text + ' ',
    needsKey ? settingsButton() : el('button', { type: 'button', class: 'link', onclick: submit }, 'Thử lại'));
}

const isBusy = () => state?.status === 'loading' && !isStale(state, Date.now());

function drawControls() {
  const length = input.value.length;
  const over = length > 500;
  $('count').textContent = `${length}/500${over ? ' · Quá dài' : ''}`;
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
    output.replaceChildren(
      card('chat', 'Chat · Slack/Teams', 'A1', state.result.chat),
      card('polite', 'Polite · Email/Formal', 'A2/B1', state.result.polite));
    if (drawnDone !== state.requestId) output.firstChild.scrollIntoView({ block: 'nearest' });
    drawnDone = state.requestId;
  } else {
    output.replaceChildren(failure(state.status === 'loading' ? { kind: 'other', message: 'quá thời gian chờ' } : state.error));
  }
  drawControls();
}

function submit() {
  const text = input.value.trim();
  if (!text || text.length > 500) return;
  $('go').disabled = true;
  chrome.runtime.sendMessage({ type: 'rewrite', input: text });
}

function reopen(item) {
  const previous = { draft: input.value, rewrite: state };
  const unsaved = input.value.trim() && input.value.trim() !== state?.input;
  input.value = item.source;
  session.set({ draft: item.source, rewrite: { input: item.source, status: 'done', result: item.result, requestId: Date.now(), startedAt: Date.now() } });
  scrollTo(0, 0);
  if (unsaved) offerUndo('Đã thay câu đang gõ', async () => {
    input.value = previous.draft;
    await session.remove('rewrite');
    await session.set(previous.rewrite ? previous : { draft: previous.draft });
    state = previous.rewrite;
    draw();
  });
}

function historyItem(item) {
  const rewrite = item.type === 'rewrite';
  const english = rewrite ? item.result.chat.en : item.result.english;
  const vietnamese = rewrite ? item.result.chat.vi : item.result.translation;
  const time = new Date(item.time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const text = el('span', { class: 'grow' },
    el('span', { class: 'clamp', lang: 'en' }, english),
    el('span', { class: 'small clamp' }, `${rewrite ? 'Viết câu' : 'Bôi đen'} · ${vietnamese} · ${time}`));
  return el('div', { class: 'item' },
    rewrite ? el('button', { type: 'button', class: 'open', onclick: () => reopen(item) }, text, icon('chevron')) : el('div', { class: 'open' }, text),
    speakButton(() => english, 'Đọc tiếng Anh'), copyButton(() => english, 'Chép tiếng Anh'));
}

function drawHistory() {
  if (!history.length) return $('history').replaceChildren(el('p', { class: 'sub' }, 'Chưa có gì trong phiên này'));
  const wipe = el('button', { type: 'button', class: 'btn', onclick: async () => {
    const saved = history;
    await session.set({ history: [] });
    offerUndo('Đã xoá lịch sử', async () => {
      let merged = saved;
      for (const item of [...history].reverse()) merged = addHistory(merged, item);
      await session.set({ history: merged });
    });
  } }, 'Xoá lịch sử');
  $('history').replaceChildren(...history.map(historyItem), wipe);
}

function drawSpeed() {
  $('speed').replaceChildren(icon('volume'), rate + 'x');
  $('speed').setAttribute('aria-label', `Tốc độ đọc ${rate}x`);
}

async function drawKeyNotice() {
  const { apiKey } = await chrome.storage.local.get('apiKey');
  $('nokey').hidden = !!apiKey;
  $('nokey').replaceChildren(errorText({ kind: 'nokey' }) + ' ', settingsButton());
}

$('speed').onclick = () => {
  rate = rate === 1 ? 0.75 : 1;
  chrome.storage.local.set({ rate });
  drawSpeed();
};
$('go').onclick = submit;
input.oninput = () => {
  session.set({ draft: input.value });
  drawControls();
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') return void (changes.apiKey && drawKeyNotice());
  if (area !== 'session') return;
  if (changes.rewrite) { state = changes.rewrite.newValue; draw(); }
  if (changes.history) { history = changes.history.newValue || []; drawHistory(); }
});

(async () => {
  loadFonts();
  const stored = await session.get(['draft', 'rewrite', 'history']);
  ({ rate = 1 } = await chrome.storage.local.get('rate'));
  state = stored.rewrite;
  history = stored.history || [];
  input.value = stored.draft || '';
  drawSpeed();
  draw();
  drawHistory();
  drawKeyNotice();
  input.focus();
})();
