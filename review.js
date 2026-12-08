// Review page: practise saved sentences (always the writeTo side) and rate each one; background.js schedules it (SM-2).
const $ = id => document.getElementById(id);
const NAMES = { mix: 'Mix', flashcard: 'Flashcard', type: 'Translate & type', reorder: 'Reorder words', listen: 'Listen & write',
  gap: 'Fill the gap', choice: 'Multiple choice', error: 'Find the error', tone: 'Change tone', make: 'Make a new sentence' };
const GRADES = ['Again', 'Hard', 'Good', 'Easy'];
// AI_RENDER[type](item, exercise) draws an AI card from background.js's { exercise }.
const AI_RENDER = {
  gap: (item, x) => aiCard(item, 'gap', [ask(`Fill the gap in ${langName(langs.writeTo)}`), prompt(x.prompt), item.meaning && el('p', { class: 'sub', lang: item.from }, item.meaning)],
    { field: true, solution: x.answer, why: x.why, diff: true }),
  choice: (item, x) => aiCard(item, 'choice', [prompt(item.sentence), el('p', { class: 'sub', lang: langs.writeFrom }, x.question)],
    { options: x.options, correct: x.answer, solution: x.options[x.answer], why: x.why }),
  error: (item, x) => aiCard(item, 'error', [ask('Find the error and write the sentence correctly'), prompt(x.broken)],
    { field: true, solution: x.answer, why: x.why, diff: true }),
  tone: (item, x) => aiCard(item, 'tone', [prompt(item.sentence), el('p', { class: 'sub', lang: langs.writeFrom }, x.prompt)],
    { field: true, solution: x.answer, label: 'Suggested' }),
  make: (item, x) => aiCard(item, 'make', [prompt(item.sentence), el('p', { class: 'sub', lang: langs.writeFrom }, x.prompt)],
    { field: true, solution: x.example, label: 'Example' }),
};
// Error kinds whose errorText isn't about translating; any other failure gets a generic reason.
const AI_REASONS = ['nokey', 'badkey', 'quota', 'overloaded'];

let saved = {}; // storage.local.saved, tombstones included
let langs = { writeTo: 'en' };
let hasKey = false, voice = true, chosen = 'mix';
let mode = 'start'; // 'empty' | 'nodue' | 'card' | 'done'
let queue = [], pos = 0, tally = [0, 0, 0, 0], movedToKnown = 0;
let current = null; // { item, revealed, busy, reveal }
let showing = 0; // bumps per card, so a late AI reply for a card already gone is dropped
let ahead = null; // { key, chosen, type, reply }: the next card's AI exercise, asked for while this card is shown

const mine = () => Object.values(saved).filter(x => !x.deleted && x.card && sameLang(x.lang, langs.writeTo));
const liveItem = key => { const x = saved[key]; return x && !x.deleted && x.card && sameLang(x.lang, langs.writeTo) ? x : null; };
const dayStart = t => new Date(t).setHours(0, 0, 0, 0);
const daysUntil = due => Math.round((dayStart(due) - dayStart(Date.now())) / 864e5);
const button = (label, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, label);
const ask = text => el('p', { class: 'sub' }, text);
const prompt = text => el('div', { class: 'prompt', lang: langs.writeTo }, text);
const askExercise = (type, key) => chrome.runtime.sendMessage({ type: 'exercise', exerciseType: type, key }).catch(() => undefined);
const pickNow = () => { const t = pickType(effectiveType(), hasKey, Math.random); return t === 'listen' && !voice ? 'flashcard' : t; };

function voiceReady(lang) {
  return new Promise(resolve => {
    const found = () => !!pickVoice(speechSynthesis.getVoices(), lang);
    if (speechSynthesis.getVoices().length) return resolve(found());
    speechSynthesis.addEventListener('voiceschanged', () => resolve(found()), { once: true });
    setTimeout(() => resolve(found()), 1000);
  });
}

function drawStats() {
  const now = Date.now(), list = mine();
  $('learning').textContent = `Learning: ${langName(langs.writeTo)}`;
  $('stats').replaceChildren(...[['Due today', list.filter(x => isDue(x.card, now)).length],
    ['Learning', list.filter(x => !isKnown(x.card)).length], ['Known', list.filter(x => isKnown(x.card)).length]]
    .map(([label, n]) => el('div', { class: 'tile' }, el('dt', {}, label), el('dd', {}, String(n)))));
}

// Icon and words, never a colour alone.
function status(card, now) {
  if (isDue(card, now)) return ['cards', 'Due today'];
  if (isKnown(card)) return ['check', 'Known'];
  const d = daysUntil(card.due);
  return ['bookmark', `Next review in ${d} day${d === 1 ? '' : 's'}`];
}

function drawList() {
  if ($('list').querySelector('.asking')) return; // an open ask redraws the list when answered
  const now = Date.now();
  $('list').replaceChildren(...mine().sort((a, b) => a.card.due - b.card.due).map(item => {
    const [ic, text] = status(item.card, now);
    const acts = el('div', { class: 'acts' }, menuButton(`More actions: ${item.sentence}`,
      [{ label: 'Remove from review', icon: 'trash', danger: true, onSelect: () => remove(item, row, acts) }]));
    const row = el('li', { class: isDue(item.card, now) ? 'srow due' : 'srow' }, el('span', { class: 'st' }, icon(ic)),
      el('div', { class: 'grow' }, el('div', { class: 'clamp', lang: langs.writeTo }, item.sentence), el('div', { class: 'small' }, text)), acts);
    return row;
  }));
}

// Same inline ask as the popup's: "Remove from review? Progress is lost." [Remove] [Cancel], in the row itself.
function askRemove(row, acts) {
  return new Promise(resolve => {
    const kept = [...acts.childNodes];
    const answer = ok => {
      row.classList.remove('asking');
      acts.onkeydown = null;
      acts.replaceChildren(...kept);
      if (!ok) kept[0].querySelector('button').focus();
      resolve(ok);
      drawList();
    };
    const cancel = button('Cancel', () => answer(false), 'btn s');
    row.classList.add('asking');
    acts.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); answer(false); } };
    acts.replaceChildren(el('span', { class: 'ask', role: 'alert' }, 'Remove from review? Progress is lost.'),
      button('Remove', () => answer(true), 'btn s danger'), cancel);
    cancel.focus();
  });
}
async function remove(item, row, acts) {
  if (item.card.reps > 0 && !(await askRemove(row, acts))) return;
  const r = await chrome.runtime.sendMessage({ type: 'removeSaved', key: item.key }).catch(() => null);
  $('note').replaceChildren(r?.ok ? '' : el('p', { class: 'bad', role: 'alert' }, 'Couldn\'t remove. Try again.'));
  if (r?.ok) $('listTitle').focus(); // the row is gone; keep the keyboard user in the list
}

// The chosen type, or Mix when it can't run here (no key, no voice).
function effectiveType() {
  if (AI_TYPES.includes(chosen) && !hasKey) return 'mix';
  if (chosen === 'listen' && !voice) return 'mix';
  return NAMES[chosen] ? chosen : 'mix';
}
function drawSelect() {
  const noVoice = `No voice for ${langName(langs.writeTo)} on this device`;
  const opt = (id, off, why) => {
    const o = el('option', { value: id }, NAMES[id] + (off ? ` (${why})` : ''));
    if (off) { o.disabled = true; o.title = why; }
    return o;
  };
  $('type').replaceChildren(opt('mix'),
    el('optgroup', { label: 'Works offline' }, ...OFFLINE_TYPES.map(t => opt(t, t === 'listen' && !voice, noVoice))),
    el('optgroup', { label: 'Uses your API key' }, ...AI_TYPES.map(t => opt(t, !hasKey, 'Add an API key in settings'))));
  $('type').value = effectiveType();
}
$('type').onchange = e => {
  chosen = e.target.value;
  chrome.storage.local.set({ reviewType: chosen });
  if (mode === 'card' && current && !current.revealed) show(); // same card, new type
};

function start(anyway = false) {
  const now = Date.now(), list = mine().sort((a, b) => a.card.due - b.card.due);
  tally = [0, 0, 0, 0]; movedToKnown = 0; pos = 0; current = null; showing++;
  $('warn').replaceChildren();
  $('counter').textContent = '';
  if (!list.length) { mode = 'empty'; return drawEmpty(); }
  queue = list.filter(x => isDue(x.card, now) !== anyway).map(x => x.key); // anyway: the not-due ones, still rated
  if (!queue.length) { mode = 'nodue'; return drawNoDue(list); }
  mode = 'card';
  show();
}

function drawEmpty() {
  $('card').replaceChildren(el('h2', {}, 'No saved sentences yet'),
    el('ol', { class: 'steps' }, el('li', {}, 'Open the extension'), el('li', {}, 'Write or translate'), el('li', {}, 'Press the bookmark')));
}

function drawNoDue(list) {
  const d = daysUntil(list[0].card.due); // sorted by due, none due today
  const n = list.filter(x => daysUntil(x.card.due) === d).length;
  const when = d === 1 ? 'tomorrow' : `in ${d} days`;
  const anyway = button('Practice anyway', () => start(true));
  $('card').replaceChildren(el('h2', {}, 'All done for today'),
    el('p', { class: 'sub' }, `Next review ${when}: ${n} sentence${n === 1 ? '' : 's'}`), anyway);
}

function finish() {
  const rated = tally.reduce((a, b) => a + b, 0);
  if (!rated) return start(); // every card was removed before it was rated
  mode = 'done'; current = null;
  $('counter').textContent = '';
  const title = el('h2', { tabindex: '-1' }, 'Session complete');
  $('card').replaceChildren(title,
    el('p', { class: 'sub' }, `You reviewed ${rated} sentence${rated === 1 ? '' : 's'}.`),
    el('dl', { class: 'tally' }, ...GRADES.map((g, i) => el('div', { class: 'tile' }, el('dt', {}, g), el('dd', {}, String(tally[i]))))),
    el('p', {}, `${movedToKnown} moved to Known`),
    button('Continue', () => start()));
  title.focus();
}

function show() {
  const id = ++showing;
  stopSpeaking();
  $('warn').replaceChildren();
  while (pos < queue.length && !liveItem(queue[pos])) pos++; // removed meanwhile
  if (pos >= queue.length) return finish();
  const item = liveItem(queue[pos]);
  $('counter').textContent = `${pos + 1} / ${queue.length}`;
  // A prefetch made for another card or another chosen type is stale: drop it.
  const fetched = ahead?.key === item.key && ahead.chosen === effectiveType() ? ahead : null;
  const type = fetched ? fetched.type : pickNow();
  prefetch();
  if (!AI_TYPES.includes(type)) return render(item, type);
  current = null;
  $('card').replaceChildren(el('p', { class: 'sub loading', role: 'status' }, `Making a ${NAMES[type].toLowerCase()} exercise…`));
  (fetched ? fetched.reply : askExercise(type, item.key)).then(reply => {
    if (id !== showing) return;
    if (reply?.exercise) return AI_RENDER[type](item, reply.exercise);
    const reason = AI_REASONS.includes(reply?.error?.kind) ? errorText(reply.error) : 'The AI didn’t answer.';
    $('warn').replaceChildren(el('p', { class: 'warn', role: 'status' }, `Couldn't make a “${NAMES[type]}” exercise. ${reason} Showing a flashcard instead.`));
    render(item, 'flashcard');
  });
}

// Asks for the next card's exercise now (in memory only), so it is ready when that card comes; offline types need nothing.
function prefetch() {
  let n = pos + 1;
  while (n < queue.length && !liveItem(queue[n])) n++;
  ahead = null;
  if (n >= queue.length) return;
  const key = queue[n], type = pickNow();
  if (AI_TYPES.includes(type)) ahead = { key, chosen: effectiveType(), type, reply: askExercise(type, key) };
}

function shuffled(n) {
  const order = [...Array(n).keys()];
  for (let tries = 0; tries < 5 && order.every((v, i) => v === i) && n > 1; tries++)
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

// One offline card: prompt, answer area, "Show answer"; reveal adds the answer and the four ratings.
function render(item, type) {
  const to = langs.writeTo, toName = langName(to), card = $('card');
  const ask = { flashcard: `Recall it in ${toName}`, type: `Write it in ${toName}`, reorder: `Put the ${toName} words in order` }[type];
  const body = [el('p', { class: 'small' }, NAMES[type])];
  let field = null, answer = () => '';
  if (type === 'listen') {
    body.push(el('p', { class: 'sub' }, `Listen and write what you hear in ${toName}.`),
      el('button', { type: 'button', class: 'btn play', onclick: () => speak(item.sentence, to) }, icon('volume'), 'Play'));
    speak(item.sentence, to);
  } else body.push(el('p', { class: 'sub' }, ask), el('div', { class: 'prompt', lang: item.from }, item.meaning || item.source));
  if (type === 'type' || type === 'listen') {
    field = el('textarea', { rows: 2, lang: to, 'aria-label': `Your answer in ${toName}`, spellcheck: 'false',
      onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); reveal(); } } });
    answer = () => field.value.trim();
    body.push(field, el('p', { class: 'small' }, 'Enter to show the answer'));
  }
  let tiles = [];
  if (type === 'reorder') {
    const words = item.sentence.split(/\s+/).filter(Boolean);
    const slot = el('div', { class: 'slot', role: 'group', 'aria-label': 'Your sentence' });
    const pool = el('div', { class: 'words', role: 'group', 'aria-label': 'Words to place' });
    tiles = shuffled(words.length).map(i => el('button', { type: 'button', lang: to, onclick: e => {
      const b = e.currentTarget;
      (b.parentNode === pool ? slot : pool).append(b);
      b.focus(); // moving a node drops its focus
    } }, words[i]));
    pool.append(...tiles);
    answer = () => [...slot.children].map(b => b.textContent).join(' ');
    body.push(slot, pool);
  }
  const showBtn = button('Show answer', reveal, 'btn m show');
  body.push(showBtn);
  card.replaceChildren(...body);
  current = { item, revealed: false, busy: false, reveal };
  (field || card).focus();

  function reveal() {
    if (current?.item !== item || current.revealed) return;
    current.revealed = true;
    if (field) field.readOnly = true;
    tiles.forEach(t => { t.disabled = true; });
    const typed = answer();
    const ipa = [item.extra?.ipa, item.extra?.reading].filter(Boolean).join(' · ');
    const [rating, good] = ratings(item);
    showBtn.replaceWith(el('div', { class: 'reveal' },
      typed && el('h3', {}, 'Your answer'), typed && el('div', { class: 'yours', lang: to }, diffView(wordDiff(typed, item.sentence))),
      el('h3', {}, 'Answer'),
      el('div', { class: 'row' }, el('div', { class: 'grow said', lang: to }, item.sentence), speakButton(() => item.sentence, 'Read aloud', to)),
      ipa && el('div', { class: 'ipa' }, ipa),
      type === 'listen' && el('div', { class: 'sub', lang: item.from }, item.meaning),
      rating));
    good.focus(); // Good: 1–4 work right away
  }
}

// The four rating buttons, and Good to focus.
function ratings(item) {
  const now = Date.now();
  const grades = GRADES.map((g, i) => {
    const next = intervalLabel(item.card, i + 1, now);
    return el('button', { type: 'button', class: 'btn', 'aria-label': `${g}, next review in ${next}`, 'aria-keyshortcuts': String(i + 1),
      onclick: () => rate(i + 1) }, el('span', {}, g), el('span', { class: 'small' }, next), el('kbd', { 'aria-hidden': 'true' }, String(i + 1)));
  });
  return [el('div', { class: 'rate', role: 'group', 'aria-label': 'How well did you know it? Keys 1 to 4' }, ...grades), grades[2]];
}

// One AI card, the same flow as render(): a text field or options A–C, "Show answer"; reveal adds the solution, why and the ratings.
// Picking an option reveals.
function aiCard(item, type, top, { field: hasField, options, correct, solution, label = 'Answer', why, diff }) {
  const to = langs.writeTo, toName = langName(to), card = $('card');
  const body = [el('p', { class: 'small' }, NAMES[type]), ...top];
  let field = null, picked = -1, opts = [];
  if (hasField) {
    field = el('textarea', { rows: 2, lang: to, 'aria-label': `Your answer in ${toName}`, spellcheck: 'false',
      onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); reveal(); } } });
    body.push(field, el('p', { class: 'small' }, 'Enter to show the answer'));
  }
  if (options) {
    opts = options.map((o, i) => el('button', { type: 'button', class: 'btn opt', lang: to, 'aria-keyshortcuts': 'ABC'[i],
      onclick: () => pick(i) }, el('kbd', { 'aria-hidden': 'true' }, 'ABC'[i]), el('span', { class: 'grow' }, o)));
    body.push(el('div', { class: 'opts', role: 'group', 'aria-label': 'Options, keys A to C' }, ...opts));
  }
  const showBtn = button('Show answer', reveal, 'btn m show');
  body.push(showBtn);
  card.replaceChildren(...body);
  current = { item, revealed: false, busy: false, reveal, pick: options && pick };
  (field || card).focus();

  function pick(i) {
    if (!opts[i] || current?.item !== item || current.revealed) return;
    picked = i;
    reveal();
  }
  function reveal() {
    if (current?.item !== item || current.revealed) return;
    current.revealed = true;
    if (field) field.readOnly = true;
    opts.forEach((b, i) => { // words, never a colour alone
      b.disabled = true;
      if (i === correct || i === picked) b.append(el('span', { class: 'small' }, i === correct ? (i === picked ? 'Right' : 'Correct answer') : 'Your pick'));
    });
    const typed = field ? field.value.trim() : '';
    const [rating, good] = ratings(item);
    showBtn.replaceWith(el('div', { class: 'reveal' },
      typed && el('h3', {}, 'Your answer'), typed && el('div', { class: 'yours', lang: to }, diff ? diffView(wordDiff(typed, solution)) : typed),
      el('h3', {}, label),
      el('div', { class: 'row' }, el('div', { class: 'grow said', lang: to }, solution), speakButton(() => solution, 'Read aloud', to)),
      why && el('p', { class: 'sub', lang: langs.writeFrom }, why),
      rating));
    good.focus();
  }
}

async function rate(grade) {
  if (!current?.revealed || current.busy) return;
  current.busy = true;
  const { item } = current;
  const r = await chrome.runtime.sendMessage({ type: 'rateSaved', key: item.key, grade }).catch(() => null);
  if (!r?.ok) {
    current.busy = false;
    $('warn').replaceChildren(el('p', { class: 'bad', role: 'alert' }, 'Couldn\'t save your rating. Try again.'));
    return;
  }
  tally[grade - 1]++;
  if (!isKnown(item.card) && isKnown(r.item?.card || schedule(item.card, grade, Date.now()))) movedToKnown++;
  if (grade === 1) queue.push(item.key); // Again: once more this session
  pos++;
  show();
}

// Space reveals only from the page or the card (a focused button keeps its own Space); 1–4 rate and A–D pick unless typing.
document.addEventListener('keydown', e => {
  if (mode !== 'card' || !current || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, typing = t.matches('textarea:not([readonly]), input, select');
  if (e.key === ' ' && !current.revealed && (t === document.body || t === $('card'))) { e.preventDefault(); current.reveal(); }
  else if (/^[1-4]$/.test(e.key) && current.revealed && !typing) { e.preventDefault(); rate(+e.key); }
  else if (/^[a-d]$/i.test(e.key) && current.pick && !current.revealed && !typing) { e.preventDefault(); current.pick('abcd'.indexOf(e.key.toLowerCase())); }
});

async function loadKeys() {
  const { apiKey, groqKey } = await chrome.storage.local.get(['apiKey', 'groqKey']);
  hasKey = !!(apiKey || groqKey);
  drawSelect();
}
async function loadLangs() {
  langs = await getLangs();
  voice = await voiceReady(langs.writeTo);
  drawStats(); drawList(); drawSelect();
}

chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.apiKey || c.groqKey) loadKeys();
  if (c.saved) saved = c.saved.newValue || {};
  if (LANG_KEYS.some(k => c[k])) return void loadLangs().then(() => start()); // another language: another list
  if (!c.saved) return;
  drawStats(); drawList();
  if (mode === 'empty' || mode === 'nodue') start(); // a save or a sync brought new work
  else if (mode === 'card' && pos < queue.length && !liveItem(queue[pos])) show(); // the card on screen was removed; show() skips it
});

(async () => {
  loadFonts();
  chrome.runtime.sendMessage({ type: 'syncSaved' }).catch(() => {}); // changes arrive through storage.onChanged
  const s = await chrome.storage.local.get(['saved', 'reviewType', 'apiKey', 'groqKey']);
  saved = s.saved || {};
  chosen = s.reviewType || 'mix';
  hasKey = !!(s.apiKey || s.groqKey);
  await loadLangs();
  start();
})();
