// Review page: practise saved sentences (always the writeTo side) and rate each one; background.js schedules it (SM-2).
// Screens: start (pick one exercise kind) → prep (AI kinds: every exercise is made before the first card) → lesson → done;
// the saved list is a screen of its own.
const $ = id => document.getElementById(id);
const NAMES = { flashcard: 'Flashcard', type: 'Translate and type', reorder: 'Reorder words', listen: 'Listen and write',
  gap: 'Fill the gap', choice: 'Multiple choice', error: 'Find the error', tone: 'Change tone', make: 'Make a new sentence' };
const ICONS = { flashcard: ['cards', '#7c3aed'], type: ['keyboard', '#2563eb'], reorder: ['reorder', '#ea580c'], listen: ['volume', '#0d9488'],
  gap: ['gap', '#db2777'], choice: ['list', '#2563eb'], error: ['search', '#dc2626'], tone: ['tone', '#ca8a04'], make: ['pencil', '#16a34a'] };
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
let streak = null;
let langs = { writeTo: 'en' };
let hasKey = false, voice = true, chosen = 'type';
let mode = 'start'; // 'start' | 'prep' | 'card' | 'done'
let queue = [], pos = 0, tally = [0, 0, 0, 0], movedToKnown = 0;
let runType = 'type'; // the kind this session runs, fixed at Start
let exercises = new Map(); // key → { reply, wait }: this session's AI exercises, all asked for at Start
let current = null; // { item, revealed, busy, reveal }
let showing = 0; // bumps per card and per session, so a late AI reply for something already gone is dropped
let run = 0; // bumps per session and on leaving it, so a cancelled session asks for no more batches
let filter = 'all'; // saved list: 'all' | 'due' | 'known'

const mine = () => Object.values(saved).filter(x => !x.deleted && x.card && sameLang(x.lang, langs.writeTo));
const liveItem = key => { const x = saved[key]; return x && !x.deleted && x.card && sameLang(x.lang, langs.writeTo) ? x : null; };
const dayStart = t => new Date(t).setHours(0, 0, 0, 0);
const daysUntil = due => Math.round((dayStart(due) - dayStart(Date.now())) / 864e5);
const button = (label, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, label);
const ask = text => el('p', { class: 'sub' }, text);
const prompt = text => el('div', { class: 'prompt', lang: langs.writeTo }, text);
const askExercises = (type, keys) => chrome.runtime.sendMessage({ type: 'exercises', exerciseType: type, keys }).catch(() => undefined);
// Sentences per AI call, and calls at once: a 20-sentence session is 3 requests, well inside free-tier per-minute limits.
const BATCH = 8, AT_ONCE = 2;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// Same sentence once case, punctuation and spacing are set aside.
const same = (a, b) => { const n = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, '').replace(/\s+/g, ' ').trim(); return n(a) === n(b); };

function voiceReady(lang) {
  return new Promise(resolve => {
    const found = () => !!pickVoice(speechSynthesis.getVoices(), lang);
    if (speechSynthesis.getVoices().length) return resolve(found());
    speechSynthesis.addEventListener('voiceschanged', () => resolve(found()), { once: true });
    setTimeout(() => resolve(found()), 1000);
  });
}

function go(screen, focus) {
  for (const id of ['start', 'prep', 'lesson', 'done', 'saved']) $(id).hidden = id !== screen;
  scrollTo(0, 0);
  focus?.focus();
}

// --- start ---

// Why a kind can't run here, or '' when it can.
function offReason(t) {
  if (AI_TYPES.includes(t) && !hasKey) return 'Add an API key in settings';
  if (t === 'listen' && !voice) return `No ${langName(langs.writeTo)} voice on this device`;
  return '';
}
// The chosen kind, or Translate and type when it can't run here.
const effectiveType = () => (NAMES[chosen] && !offReason(chosen) ? chosen : 'type');

function drawStats() {
  const now = Date.now(), list = mine();
  $('stats').replaceChildren(...[['Due today', list.filter(x => isDue(x.card, now)).length, ''],
    ['Learning', list.filter(x => !isKnown(x.card)).length, ' o'], ['Known', list.filter(x => isKnown(x.card)).length, ' g']]
    .map(([label, n, c]) => el('div', { class: 'tile' + c }, el('dt', {}, label), el('dd', { class: 'num' }, String(n)))));
}

function drawTypes() {
  $('keyNote').hidden = hasKey; // only a missing key needs saying
  const tile = t => {
    const why = offReason(t), [ic, color] = ICONS[t], svg = icon(ic);
    svg.style.setProperty('--ic', color);
    const b = el('button', { type: 'button', class: 'chunk type', 'aria-pressed': String(t === effectiveType()),
      onclick: () => {
        if (why) return;
        chosen = t;
        chrome.storage.local.set({ reviewType: t });
        drawTypes(); drawStart();
        $(AI_TYPES.includes(t) ? 'ai' : 'offline').children[(AI_TYPES.includes(t) ? AI_TYPES : OFFLINE_TYPES).indexOf(t)].focus(); // redrawn: keep focus on it
      } },
      el('span', { class: 'tick' }, icon('check')), svg, NAMES[t], why && el('span', { class: 'why' }, why));
    if (why) b.setAttribute('aria-disabled', 'true');
    return b;
  };
  $('offline').replaceChildren(...OFFLINE_TYPES.map(tile));
  $('ai').replaceChildren(...AI_TYPES.map(tile));
}

// streak = {n, day}: n days in a row with a rating, day = dayStart of the last one.
const streakNow = st => (st && daysUntil(st.day) >= -1 ? st.n : 0); // alive through yesterday
function drawStreak() {
  const n = streakNow(streak), live = n && daysUntil(streak.day) === 0;
  $('streak').className = 'streak' + (live ? '' : ' off');
  $('streak').setAttribute('aria-label', `${plural(n, 'day')} streak` + (n && !live ? ', review today to keep it' : ''));
  $('streak').title = $('streak').getAttribute('aria-label');
  $('streak').replaceChildren(icon('flame'), String(n));
}
function bumpStreak() {
  const today = dayStart(Date.now());
  if (streak?.day === today) return;
  streak = { n: streakNow(streak) + 1, day: today };
  chrome.storage.local.set({ streak });
}

function drawStart() {
  const now = Date.now(), list = mine(), due = list.filter(x => isDue(x.card, now));
  $('toBub').textContent = langs.writeTo.slice(0, 2).toUpperCase();
  $('toBub').previousElementSibling.textContent = (langs.writeFrom || 'vi').slice(0, 2).toUpperCase();
  $('openSaved').replaceChildren(icon('bookmark'), `Saved sentences · ${list.length}`);
  drawStreak();
  $('emptyHelp').hidden = list.length > 0;
  $('go').hidden = !list.length;
  drawStats();
  if (!list.length) {
    $('greet').textContent = 'Save a sentence to start reviewing';
    $('summary').textContent = 'Nothing to review yet';
    return;
  }
  if (due.length) {
    $('greet').textContent = `${plural(due.length, 'sentence')} ${due.length === 1 ? 'is' : 'are'} waiting for you today`;
    $('go').textContent = 'Start review';
    $('go').onclick = () => begin(false);
  } else {
    const first = [...list].sort((a, b) => a.card.due - b.card.due)[0], d = daysUntil(first.card.due);
    const n = list.filter(x => daysUntil(x.card.due) === d).length;
    $('greet').textContent = `All done for today. Next review ${d === 1 ? 'tomorrow' : `in ${d} days`}: ${plural(n, 'sentence')}`;
    $('go').textContent = 'Practise anyway';
    $('go').onclick = () => begin(true);
  }
  $('summary').textContent = `Learning ${langName(langs.writeTo)} · ${NAMES[effectiveType()]} · ${plural(due.length || list.length, 'sentence')}`;
}

function toStart() {
  mode = 'start'; current = null; showing++; run++;
  stopSpeaking();
  drawStart();
  go('start', $('pick'));
}

// anyway: the not-due ones, still rated.
function begin(anyway) {
  const now = Date.now();
  queue = mine().sort((a, b) => a.card.due - b.card.due).filter(x => isDue(x.card, now) !== anyway).map(x => x.key);
  if (!queue.length) return drawStart();
  tally = [0, 0, 0, 0]; movedToKnown = 0; pos = 0; showing++; run++;
  runType = effectiveType();
  exercises = new Map();
  if (AI_TYPES.includes(runType)) prepare(); else lesson();
}

// --- prep: ask for every AI exercise before the first card, BATCH sentences per call ---

function prepare() {
  mode = 'prep';
  const session = run, ents = exercises, keys = [...new Set(queue)];
  for (const key of keys) {
    const ent = { reply: null };
    ent.wait = new Promise(done => { ent.done = done; });
    ents.set(key, ent);
  }
  const batches = [];
  for (let i = 0; i < keys.length; i += BATCH) batches.push(keys.slice(i, i + BATCH));
  const worker = async () => {
    while (batches.length && run === session) {
      const batch = batches.shift(), r = await askExercises(runType, batch);
      for (const key of batch) {
        const ent = ents.get(key);
        ent.reply = r?.results?.[key] || r || {}; // a whole-call failure ({ error }) goes to every key in it
        ent.done();
      }
      if (mode !== 'prep') continue; // started early: keep filling for the lesson
      drawPrep();
      if ([...ents.values()].every(e => e.reply)) lesson();
    }
  };
  for (let n = 0; n < AT_ONCE; n++) worker();
  drawPrep();
  go('prep', $('prepTitle'));
}

function drawPrep() {
  const all = [...exercises.entries()], ready = all.filter(([, e]) => e.reply).length;
  $('prepBar').style.width = `${ready / all.length * 100}%`;
  $('prepCount').textContent = `${ready} of ${all.length} ready · ${NAMES[runType]}`;
  $('prepList').replaceChildren(...all.map(([key, e]) => {
    const item = liveItem(key), failed = e.reply && !e.reply.exercise;
    return el('li', { class: 'chunk ' + (!e.reply ? 'wait' : failed ? 'fail' : 'ok') },
      !e.reply ? el('span', { class: 'spin', 'aria-hidden': 'true' }) : el('span', { class: failed ? 'dot f' : 'dot', 'aria-hidden': 'true' }, icon(failed ? 'cards' : 'check')),
      el('span', { class: 'grow', lang: langs.writeTo }, item?.sentence || ''),
      el('span', { class: 'st' }, !e.reply ? 'Writing…' : failed ? 'Flashcard instead' : 'Ready'));
  }));
  $('prepGo').hidden = !ready || ready === all.length;
  $('prepGo').textContent = `Start with the ${ready} ready`;
}
$('prepGo').onclick = () => lesson();
$('prepCancel').onclick = () => toStart();

// --- lesson ---

function lesson() {
  mode = 'card'; pos = 0;
  go('lesson');
  show();
}

function show() {
  const id = ++showing;
  stopSpeaking();
  $('warn').replaceChildren();
  while (pos < queue.length && !liveItem(queue[pos])) pos++; // removed meanwhile
  if (pos >= queue.length) return finish();
  const item = liveItem(queue[pos]);
  $('counter').textContent = `${pos + 1} / ${queue.length}`;
  $('bar').style.width = `${pos / queue.length * 100}%`; // cards done so far
  if (!AI_TYPES.includes(runType)) return render(item, runType);
  const ent = exercises.get(item.key);
  const use = reply => {
    if (id !== showing) return;
    if (reply?.exercise) return AI_RENDER[runType](item, reply.exercise);
    const reason = AI_REASONS.includes(reply?.error?.kind) ? errorText(reply.error) : 'The AI didn’t answer.';
    $('warn').replaceChildren(el('p', { class: 'warn', role: 'status' }, `Couldn't make a “${NAMES[runType]}” exercise. ${reason} Showing a flashcard instead.`));
    render(item, 'flashcard');
  };
  if (ent.reply) return use(ent.reply);
  current = null; // started before every exercise was ready: wait for this one
  $('card').replaceChildren(el('p', { class: 'sub loading', role: 'status' }, `Making a ${NAMES[runType].toLowerCase()} exercise…`));
  ent.wait.then(() => use(ent.reply));
}

$('quit').append(icon('x'));
$('quit').onclick = () => (tally.some(Boolean) ? finish() : toStart());

function shuffled(n) {
  const order = [...Array(n).keys()];
  for (let tries = 0; tries < 5 && order.every((v, i) => v === i) && n > 1; tries++)
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

// The Check row: a key hint and the button. An empty answer asks once; a second Check shows the answer anyway.
function checkRow(reveal, answer, hintText) {
  const hint = el('span', { class: 'hint' }, hintText);
  let asked = false;
  const btn = button('Check', () => {
    if (answer && !answer() && !asked) {
      asked = true;
      hint.className = 'need';
      hint.setAttribute('role', 'alert');
      hint.textContent = 'Type your answer, or press Check again to see it';
      return;
    }
    reveal();
  }, 'cta');
  return [el('div', { class: 'checkbar' }, hint, btn), btn];
}

// The answer sheet: green when right or open-ended, orange (never red) when the answer differs.
function sheet({ right, title, typed, diffFrom, solution, label, extra, item }) {
  const to = langs.writeTo;
  const [rating, good] = ratings(item);
  Game.cue(right === false ? 'miss' : 'right');
  if (right) Game.burst($('card'));
  return [el('section', { class: right === false ? 'sheet miss' : 'sheet', role: 'status', 'aria-label': 'Result' },
    el('h2', {}, title),
    typed && right === false && el('h3', {}, 'Your answer'),
    typed && right === false && el('div', { class: 'yours', lang: to }, diffFrom ? diffView(wordDiff(typed, diffFrom)) : typed),
    label && el('h3', {}, label),
    el('div', { class: 'row' }, el('div', { class: 'grow said', lang: to }, solution), speakButton(() => solution, 'Read aloud', to)),
    ...extra,
    el('h3', {}, 'How well did you know it?'),
    rating), good];
}

// One offline card: prompt, answer area, Check; Check adds the answer sheet with the four ratings.
function render(item, type) {
  const to = langs.writeTo, toName = langName(to), card = $('card');
  const askText = { flashcard: `Recall it in ${toName}`, type: `Write this in ${toName}`, reorder: `Put the ${toName} words in order` }[type];
  const body = [el('span', { class: 'kind' }, NAMES[type])];
  let field = null, answer = () => '';
  if (type === 'listen') {
    body.push(el('p', { class: 'sub' }, `Listen and write what you hear in ${toName}.`),
      el('button', { type: 'button', class: 'ghost play', onclick: () => speak(item.sentence, to) }, icon('volume'), 'Play'));
    speak(item.sentence, to);
  } else body.push(el('p', { class: 'sub' }, askText), el('div', { class: 'prompt', lang: item.from }, item.meaning || item.source));
  if (type === 'type' || type === 'listen') {
    field = el('textarea', { rows: 2, lang: to, 'aria-label': `Your answer in ${toName}`, spellcheck: 'false', placeholder: `Type in ${toName}`,
      onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); check.click(); } } });
    answer = () => field.value.trim();
    body.push(field);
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
  const [row, check] = checkRow(reveal, type === 'flashcard' ? null : answer, field ? 'Press Enter to check' : 'Press Space to check');
  body.push(row);
  card.replaceChildren(...body);
  current = { item, revealed: false, busy: false, reveal };
  (field || card).focus();

  function reveal() {
    if (current?.item !== item || current.revealed) return;
    current.revealed = true;
    if (field) field.readOnly = true;
    tiles.forEach(t => { t.disabled = true; });
    const typed = answer();
    const right = typed ? same(typed, item.sentence) : undefined;
    const ipa = [item.extra?.ipa, item.extra?.reading].filter(Boolean).join(' · ');
    const [s, good] = sheet({ right, item, typed, diffFrom: item.sentence, solution: item.sentence,
      title: right ? 'That’s right' : right === false ? 'Here’s the answer' : 'Answer',
      extra: [ipa && el('div', { class: 'ipa' }, ipa), type === 'listen' && el('div', { class: 'sub', lang: item.from }, item.meaning)] });
    row.replaceWith(s);
    good.focus(); // Good: 1–4 work right away
  }
}

// The four rating buttons, and Good to focus.
function ratings(item) {
  const now = Date.now();
  const grades = GRADES.map((g, i) => {
    const next = intervalLabel(item.card, i + 1, now);
    return el('button', { type: 'button', 'aria-label': `${g}, next review in ${next}`, 'aria-keyshortcuts': String(i + 1),
      onclick: () => rate(i + 1) }, el('span', { class: 'g' }, g), el('span', {}, next));
  });
  return [el('div', { class: 'rate', role: 'group', 'aria-label': 'How well did you know it? Keys 1 to 4' }, ...grades), grades[2]];
}

// One AI card, the same flow as render(): a text field or options A–C, Check; picking an option checks.
function aiCard(item, type, top, { field: hasField, options, correct, solution, label, why, diff }) {
  const to = langs.writeTo, toName = langName(to), card = $('card');
  const body = [el('span', { class: 'kind' }, NAMES[type]), ...top];
  let field = null, picked = -1, opts = [];
  if (hasField) {
    field = el('textarea', { rows: 2, lang: to, 'aria-label': `Your answer in ${toName}`, spellcheck: 'false', placeholder: `Type in ${toName}`,
      onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); check.click(); } } });
    body.push(field);
  }
  if (options) {
    opts = options.map((o, i) => el('button', { type: 'button', class: 'chunk opt', lang: to, 'aria-keyshortcuts': 'ABC'[i],
      onclick: () => pick(i) }, el('kbd', { 'aria-hidden': 'true' }, 'ABC'[i]), el('span', {}, o)));
    body.push(el('div', { class: 'opts', role: 'group', 'aria-label': 'Options, keys A to C' }, ...opts));
  }
  const [row, check] = checkRow(reveal, field && (() => field.value.trim()), field ? 'Press Enter to check' : 'Press A, B or C to pick');
  if (options) check.hidden = true; // picking is the check
  body.push(row);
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
    // open-ended kinds (tone, make) carry a label and have no single right answer
    const right = options ? picked === correct : label ? undefined : typed ? same(typed, solution) : undefined;
    const [s, good] = sheet({ right, item, typed, diffFrom: diff && solution, solution, label,
      title: right ? 'That’s right' : right === false ? 'Here’s the answer' : label === 'Example' ? 'One way to say it' : 'Answer',
      extra: [why && el('p', { class: 'sub', lang: langs.writeFrom }, why)] });
    row.replaceWith(s);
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
  bumpStreak();
  Game.cue('tap');
  if (!isKnown(item.card) && isKnown(r.item?.card || schedule(item.card, grade, Date.now()))) movedToKnown++;
  if (grade === 1) queue.push(item.key); // Again: once more this session (its AI exercise is reused)
  pos++;
  show();
}

// Space checks only from the page or the card (a focused button keeps its own Space); 1–4 rate and A–C pick unless typing.
document.addEventListener('keydown', e => {
  if (mode !== 'card' || !current || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, typing = t.matches('textarea:not([readonly]), input, select');
  if (e.key === ' ' && !current.revealed && (t === document.body || t === $('card'))) { e.preventDefault(); current.reveal(); }
  else if (/^[1-4]$/.test(e.key) && current.revealed && !typing) { e.preventDefault(); rate(+e.key); }
  else if (/^[a-c]$/i.test(e.key) && current.pick && !current.revealed && !typing) { e.preventDefault(); current.pick('abc'.indexOf(e.key.toLowerCase())); }
});

// --- done ---

function finish() {
  const rated = tally.reduce((a, b) => a + b, 0);
  if (!rated) return toStart(); // every card was removed before it was rated
  mode = 'done'; current = null; showing++; run++;
  Game.cue('done');
  $('doneSub').textContent = `You practised ${plural(rated, 'sentence')}` + (movedToKnown ? ` · ${movedToKnown} moved to Known` : '');
  $('tally').replaceChildren(...GRADES.map((g, i) => el('div', { class: 'tile' + [' r', ' o', ' g', ''][i] }, el('dt', {}, g), el('dd', { class: 'num' }, String(tally[i])))));
  const now = Date.now(), list = mine(), due = list.filter(x => isDue(x.card, now)).length;
  const later = list.filter(x => !isDue(x.card, now)).sort((a, b) => a.card.due - b.card.due);
  const d = later.length && daysUntil(later[0].card.due);
  $('doneNext').textContent = due ? `${plural(due, 'sentence')} still due today`
    : later.length ? `Next review ${d === 1 ? 'tomorrow' : `in ${d} days`}: ${plural(later.filter(x => daysUntil(x.card.due) === d).length, 'sentence')}` : '';
  $('doneMore').hidden = !!due || !later.length;
  $('doneTitle').textContent = due ? 'Session complete' : 'Review done for today'; // an Again card can be due again within minutes
  go('done', $('doneTitle'));
  Game.burst($('done').querySelector('.mascot'), 60);
}
$('doneGo').onclick = () => toStart();
$('doneMore').onclick = () => begin(true);

// --- saved list ---

// Words for the status pill, never a colour alone.
function status(card, now) {
  if (isDue(card, now)) return ['', 'Due today'];
  if (isKnown(card)) return [' k', 'Known'];
  const d = daysUntil(card.due);
  return [' l', d === 1 ? 'Tomorrow' : `In ${d} days`];
}

function drawFilters() {
  const now = Date.now(), list = mine();
  const counts = { all: list.length, due: list.filter(x => isDue(x.card, now)).length, known: list.filter(x => isKnown(x.card)).length };
  $('filters').replaceChildren(...[['all', 'All'], ['due', 'Due today'], ['known', 'Known']].map(([f, label]) =>
    el('button', { type: 'button', class: 'chunk', 'aria-pressed': String(filter === f), onclick: () => { filter = f; drawFilters(); drawList(); $('filters').querySelector('[aria-pressed=true]').focus(); } },
      `${label} · ${counts[f]}`)));
}

function drawList() {
  if ($('list').querySelector('.asking')) return; // an open ask redraws the list when answered
  const now = Date.now();
  const rows = mine().filter(x => filter === 'all' || (filter === 'due' ? isDue(x.card, now) : isKnown(x.card)))
    .sort((a, b) => a.card.due - b.card.due).map(item => {
      const [c, text] = status(item.card, now);
      const acts = el('div', { class: 'acts' }, menuButton(`More actions: ${item.sentence}`,
        [{ label: 'Remove from review', icon: 'trash', danger: true, onSelect: () => remove(item, row, acts) }]));
      const row = el('li', { class: 'chunk srow' },
        el('div', { class: 'grow' }, el('div', { class: 'en', lang: langs.writeTo }, item.sentence),
          item.meaning && el('div', { class: 'vi', lang: item.from }, item.meaning)),
        el('span', { class: 'pill' + c }, text), acts);
      return row;
    });
  $('list').replaceChildren(...(rows.length ? rows : [el('li', { class: 'empty' }, 'No sentences here')]));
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
  if (r?.ok) $('listTitle').focus(); // the row is gone; keep the keyboard user on the list
}

$('openSaved').onclick = () => { drawFilters(); drawList(); go('saved', $('listTitle')); };
$('back').append(icon('back'));
$('back').onclick = () => { drawStart(); go('start', $('openSaved')); };

// --- data ---

async function loadKeys() {
  const { apiKey, groqKey } = await chrome.storage.local.get(['apiKey', 'groqKey']);
  hasKey = !!(apiKey || groqKey);
  drawTypes(); drawStart();
}
async function loadLangs() {
  langs = await getLangs();
  voice = await voiceReady(langs.writeTo);
  drawTypes(); drawStart(); drawFilters(); drawList();
}

chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.apiKey || c.groqKey) loadKeys();
  if (c.saved) saved = c.saved.newValue || {};
  if (c.streak) { streak = c.streak.newValue || null; drawStreak(); }
  if (LANG_KEYS.some(k => c[k])) return void loadLangs().then(() => { if (mode !== 'start') toStart(); }); // another language: another list
  if (!c.saved) return;
  drawStart(); drawFilters(); drawList();
  if (mode === 'card' && pos < queue.length && !liveItem(queue[pos])) show(); // the card on screen was removed; show() skips it
});

(async () => {
  loadFonts();
  chrome.runtime.sendMessage({ type: 'syncSaved' }).catch(() => {}); // changes arrive through storage.onChanged
  const s = await chrome.storage.local.get(['saved', 'reviewType', 'apiKey', 'groqKey', 'streak']);
  saved = s.saved || {};
  streak = s.streak || null;
  chosen = NAMES[s.reviewType] ? s.reviewType : 'type'; // an old 'mix' choice falls back too
  hasKey = !!(s.apiKey || s.groqKey);
  await loadLangs();
  go('start');
})();
