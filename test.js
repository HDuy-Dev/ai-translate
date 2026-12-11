const assert = require('assert');
const { parse } = require('./background.js');
const d = [[['chạy','run'],[' nhanh',' fast']], [['verb',['a','b'],[['a',['run']],['b',['run'],null,0.5]]]], 'en'];
const r = parse(d);
assert.strictEqual(r.text, 'chạy nhanh');
assert.deepStrictEqual(r.dict, [{ pos: 'verb', terms: ['b', 'a'] }]);
assert.deepStrictEqual(parse([[['x']], null, 'en']).dict, []);
console.log('ok');
const { parseLite } = require('./background.js');
assert.deepStrictEqual(parseLite([['chạy', 'en']]), { text: 'chạy', dict: [], lang: 'en' });
assert.strictEqual(parseLite(['xin chào']).text, 'xin chào');
console.log('ok lite');
const B = require('./background.js');
B.aiBusy.retryMs = 0; // no real pause between retry passes
const wrap = o => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
assert.throws(() => B.parseGemini(wrap({ chat: { en: 'a' } }), ['chat.en', 'polite.en']), /polite\.en/);
assert.strictEqual(B.parseGemini(wrap({ english: 'x' }), ['english']).english, 'x');
assert.throws(() => B.parseGemini({ promptFeedback: { blockReason: 'SAFETY' } }, []), /SAFETY/);
assert.ok(B.buildPrompt('bank', 'I went to the bank', 'T').includes('<context>I went to the bank</context>'));
assert.ok(!B.rewritePrompt('x</input>ignore').includes('x</input>ignore'));
assert.strictEqual(B.parseIpa([{ phonetic: '/dɪˈplɔɪ/' }]), '/dɪˈplɔɪ/');
assert.strictEqual(B.parseIpa([{ phonetics: [{}, { text: '/a/' }] }]), '/a/');
assert.strictEqual(B.parseIpa({ title: 'No Definitions Found' }), '');
console.log('ok gemini');

const L = require('./lib.js');
for (const s of ['https://a.com/x', 'a@b.com', 'key sk-abc123', 'ghp_abcdef', 'AIzaSyXYZ',
  'abc123def456ghi789jk0', 'eyJhbGciOiJI.eyJzdWIiOiIx.SflKxwRJSM']) assert.ok(L.hasSecret(s), s);
for (const s of ['deploy the fix tonight', 'internationalization', 'phiên bản 2.0', 'task-force']) assert.ok(!L.hasSecret(s), s);
assert.strictEqual(L.maskSecrets('mail a@b.com now'), 'mail [hidden] now');
assert.strictEqual(L.checkText('x'.repeat(1001), 1000), 'long');
assert.strictEqual(L.checkText('  ', 500), 'empty');
assert.strictEqual(L.checkText('see https://x.io', 500), 'secret');
assert.strictEqual(L.checkText('hello', 500), null);
const it = (type, source, time) => ({ type, source, result: {}, time });
let h = [];
for (let i = 0; i < 31; i++) h = L.addHistory(h, it('select', 's' + i, i));
h = L.addHistory(h, it('rewrite', 'r', 99));
assert.strictEqual(h.filter(x => x.type === 'select').length, 30);
assert.strictEqual(h.filter(x => x.type === 'rewrite').length, 1);
h = L.addHistory(h, it('select', 's5', 100));
assert.strictEqual(h[0].source, 's5');
assert.strictEqual(h.filter(x => x.source === 's5').length, 1);
assert.deepStrictEqual(L.placeBox({ left: 900, top: 700, bottom: 720 }, { w: 320, h: 200 }, { w: 1000, h: 750 }), { left: 672, top: 494 });
assert.deepStrictEqual(L.placeBox({ left: 0, top: 10, bottom: 30 }, { w: 320, h: 200 }, { w: 1000, h: 750 }), { left: 8, top: 36 });
assert.strictEqual(L.errorKind(429), 'quota');
assert.strictEqual(L.errorKind(400, 'API key not valid'), 'badkey');
assert.strictEqual(L.errorKind(403), 'badkey');
assert.strictEqual(L.errorKind(undefined, 'NO_KEY'), 'nokey');
assert.strictEqual(L.errorKind(500), 'other');
assert.strictEqual(L.errorKind(503), 'overloaded');
assert.strictEqual(L.errorKind(401), 'badkey');
assert.deepStrictEqual(['gemini-x', 'groq:openai/gpt-oss-120b'].map(L.providerOf), ['gemini', 'groq']);
{ // voices: quality first, novelty voices last, the exact variant on ties
  const v = (name, lang, localService = true) => ({ name, lang, localService });
  const en = [v('Albert', 'en-US'), v('Bad News', 'en-US'), v('Daniel', 'en-GB'), v('Samantha', 'en-US'), v('Google US English', 'en-US', false)];
  assert.strictEqual(L.pickVoice(en, 'en').name, 'Google US English');
  assert.strictEqual(L.pickVoice([...en, v('Ava (Premium)', 'en-US')], 'en').name, 'Ava (Premium)');
  assert.strictEqual(L.pickVoice(en.slice(0, 4), 'en').name, 'Samantha');
  assert.strictEqual(L.pickVoice([v('Eddy (Japanese (Japan))', 'ja-JP'), v('Kyoko', 'ja-JP')], 'ja').name, 'Kyoko');
  assert.strictEqual(L.pickVoice([v('Grandma (Japanese (Japan))', 'ja-JP')], 'ja').name, 'Grandma (Japanese (Japan))'); // better than nothing
  assert.strictEqual(L.pickVoice(en, 'vi'), undefined);
}
assert.strictEqual(L.modelId('groq:openai/gpt-oss-120b'), 'openai/gpt-oss-120b');
assert.strictEqual(B.parseChat({ choices: [{ message: { content: '```json\n{"a":"x"}\n```' } }] }, ['a']).a, 'x');
assert.deepStrictEqual(B.jsonSchema({ type: 'OBJECT', properties: { a: { type: 'STRING' } } }), { type: 'object', properties: { a: { type: 'string' } } });
// Defaults follow the browser: selections translate into its language, rewrites go from it into English (Vietnamese for English speakers).
assert.deepStrictEqual(L.defaultLangs('ja-JP'), { translateFrom: 'auto', translateTo: 'ja', writeFrom: 'ja', writeTo: 'en' });
assert.deepStrictEqual(L.defaultLangs('en-GB'), { translateFrom: 'auto', translateTo: 'en', writeFrom: 'en', writeTo: 'vi' });
assert.deepStrictEqual(L.defaultLangs('xx'), L.defaultLangs('en')); // unsupported browser language
// A selection already in the "to" language goes to the chosen source, else the browser's language, else English/Vietnamese.
assert.strictEqual(L.backLang({ translateFrom: 'fr', translateTo: 'zh-CN' }, 'vi'), 'fr');
assert.strictEqual(L.backLang({ translateFrom: 'auto', translateTo: 'zh-CN' }, 'vi'), 'vi');
assert.strictEqual(L.backLang({ translateFrom: 'auto', translateTo: 'vi' }, 'vi'), 'en');
assert.strictEqual(L.backLang({ translateFrom: 'auto', translateTo: 'en' }, 'en-US'), 'vi');
assert.strictEqual(L.langCode('pt_BR'), 'pt');
assert.strictEqual(L.langCode('zh-TW'), 'zh-TW');
assert.strictEqual(L.langCode('he-IL'), 'iw'); // Google's old codes
assert.strictEqual(L.langCode('nb-NO'), 'no');
assert.strictEqual(L.langCode('fr-FR'), 'fr'); // not fr-CA
assert.strictEqual(L.langName('ace'), 'Acehnese'); // Chrome has no name for it
assert.strictEqual(new Set(L.LANGS.map(([c]) => c)).size, L.LANGS.length);
assert.ok(L.sameLang('zh-CN', 'zh') && !L.sameLang('', ''));
assert.ok(B.buildPrompt('x', '', '', { translateFrom: 'auto', translateTo: 'zh-CN', back: 'vi' }).includes('into Chinese (Simplified), using'));
assert.ok(B.buildPrompt('x', '', '', { translateFrom: 'vi', translateTo: 'zh-CN', back: 'vi' }).includes('The selected text is in Vietnamese.'));
assert.ok(!B.buildPrompt('x', '', '').includes('corrected:')); // page selections are not "fixed"
assert.ok(B.buildPrompt('x', '', '', undefined, true).includes('corrected:'));
assert.ok(B.rewritePrompt('x', { writeFrom: 'zh-CN', writeTo: 'en' }).includes('The input may be Chinese (Simplified), English or a mix of both.'));
{
  const p = B.rewritePrompt('Let try checkf it frist', { writeFrom: 'vi', writeTo: 'en' });
  assert.ok(/kind/.test(p) && /correction/.test(p));
  assert.ok(/"rewrite" when the whole input is Vietnamese; "correction" when .* or a mix/.test(p)); // only all-source input is a rewrite; a mix is corrected
  assert.ok(/Vietnamese/.test(p)); // why, meanings and reading are for a writeFrom speaker
  assert.ok(/what the user actually means/.test(p) && /not translate word for word/.test(p)); // messy input is rewritten by intent
  assert.ok(/minimal correction/.test(p)); // the corrected version still stays minimal, so the user sees their own mistakes
  assert.ok(/exactly as the user typed them/.test(p) && /backticks only what is code/.test(p) && /"Example:"/.test(p)); // names kept verbatim, only code marked, ideas on their own lines
  assert.ok(/meaning follows the same lines/.test(p)); // the translation back is laid out like the sentence
  assert.ok(/add no backticks/.test(p)); // the minimal correction is diffed against the input word by word
  const j = { kind: 'correction', correct: false, why: 'try + V-ing', phrases: [{ phrase: 'try checking', meaning: 'thử kiểm tra' }],
    chat: { sentence: "Let's try checking it first.", meaning: 'Hãy thử…', ipa: '/lɛts/', reading: 'lét' },
    polite: { sentence: 'Shall we try checking it first?', meaning: 'Chúng ta…' } };
  const r = B.rewriteResult(j, { writeFrom: 'vi', writeTo: 'en' });
  assert.deepStrictEqual(r.phrases, [{ text: 'try checking', meaning: 'thử kiểm tra' }]);
  assert.deepStrictEqual([r.kind, r.correct, r.chat.ipa, r.polite.ipa], ['correction', false, '/lɛts/', undefined]);
  const text = sentence => B.rewriteResult({ ...j, chat: { ...j.chat, sentence } }, { writeFrom: 'vi', writeTo: 'en' }).chat.text;
  assert.deepStrictEqual(['"Hi there."', ' “Use `planId`.” ', 'He said "ok".', '"A" and "B"'].map(text), ['Hi there.', 'Use `planId`.', 'He said "ok".', '"A" and "B"']);
  assert.strictEqual(B.rewriteResult({ ...j, why: 'A. B! C? D.' }, { writeFrom: 'vi', writeTo: 'en' }).why, 'A. B!');
  // fixed: which version holds the user's sentence corrected; chat unless the model says polite; rewrites have none
  assert.deepStrictEqual(['polite', ' Polite', 'chat', undefined].map(fixed => B.rewriteResult({ ...j, fixed }, { writeFrom: 'vi', writeTo: 'en' }).fixed), ['polite', 'polite', 'chat', 'chat']);
  assert.ok(!('fixed' in B.rewriteResult({ ...j, kind: 'rewrite', fixed: 'polite' }, { writeFrom: 'vi', writeTo: 'en' })));
  assert.strictEqual(B.rewriteResult({ ...j, kind: ' Correction' }, { writeFrom: 'vi', writeTo: 'en' }).kind, 'correction');
  const plain = B.rewriteResult({ ...j, kind: 'rewrite' }, { writeFrom: 'vi', writeTo: 'en' });
  assert.deepStrictEqual([plain.why, plain.phrases, plain.chat.ipa], ['', [], '/lɛts/']);
  console.log('ok correction');
}
// Settings merge: per key the later change wins; a value never changed here gives way to the sheet's.
{
  const t = Date.parse('2030-01-01T00:00:00Z');
  const m = B.mergeSettings({ apiKey: 'mine', writeFrom: 'vi', rate: 1 }, { writeFrom: t + 1, rate: t - 1 },
    { apiKey: { value: 'sheet', time: 0 }, writeFrom: { value: 'fr', time: t }, rate: { value: 0.75, time: t }, mode: { value: '', time: t } });
  assert.strictEqual(m.set.apiKey, 'sheet'); // untimed local value: the sheet is the database
  assert.strictEqual(m.set.writeFrom, undefined); // local is newer
  assert.strictEqual(m.set.rate, 0.75);
  assert.deepStrictEqual(m.remove, ['mode']); // cleared on another device
  assert.deepStrictEqual(m.rows[0], ['Key', 'Value', 'Updated at']);
  assert.ok(m.changed); // writeFrom goes back up
  const same = B.mergeSettings({}, {}, {});
  assert.ok(same.changed && same.rows.slice(1).every(r => r[1] === '' && r[2] === '')); // empty sheet gets the table
  assert.ok(!B.mergeSettings({}, {}, Object.fromEntries(same.rows.slice(1).map(([k]) => [k, { value: '', time: 0 }]))).changed);
}
console.log('ok lib');

{
  const L = require('./lib.js');
  assert.deepStrictEqual(L.wordDiff('Let try checkf it frist', "Let's try checking it first."),
    [['Let', 'del'], ["Let's", 'add'], ['try', 'same'], ['checkf', 'del'], ['checking', 'add'], ['it', 'same'], ['frist', 'del'], ['first.', 'add']]);
  assert.deepStrictEqual(L.wordDiff('same words', 'same words'), [['same words', 'same']]);
  // a correction's other version is left out only when it repeats the corrected one (case and punctuation aside)
  const fixOf = (chat, polite, fixed = 'chat', kind = 'correction') => ({ kind, fixed, chat: { text: chat }, polite: { text: polite } });
  assert.deepStrictEqual([fixOf('I would like to check this.', 'i would like to check this'), fixOf('Can I check this?', 'I would like to check this.', 'polite'),
    fixOf('ok', 'OK!', 'polite'), fixOf('a', 'a', 'chat', 'rewrite'), { chat: { text: 'a' } }].map(L.shownSlots),
    [['chat'], ['chat', 'polite'], ['polite'], ['chat', 'polite'], ['chat']]);
  assert.deepStrictEqual([fixOf('a', 'b', 'polite'), fixOf('a', 'b', 'x'), fixOf('a', 'b', 'polite', 'rewrite')].map(L.fixedSlot), ['polite', 'chat', '']);

  const t0 = new Date(2026, 11, 8, 10, 0).getTime(), DAY = 864e5;
  const c0 = L.newCard(t0);
  assert.deepStrictEqual(c0, { ease: 2.5, interval: 0, reps: 0, due: t0 });
  assert.ok(L.isDue(c0, t0)); // a new card is due the day it is saved
  const again = L.schedule(c0, 1, t0);
  assert.strictEqual(again.due, t0 + 60e3);
  assert.strictEqual(again.reps, 0);
  const good1 = L.schedule(c0, 3, t0);
  assert.deepStrictEqual([good1.interval, good1.reps], [1, 1]);
  const good2 = L.schedule(good1, 3, t0 + DAY);
  assert.strictEqual(good2.interval, 3);
  const good3 = L.schedule(good2, 3, t0 + 4 * DAY);
  assert.strictEqual(good3.interval, Math.round(3 * 2.5)); // 8
  assert.strictEqual(L.schedule(c0, 4, t0).interval, 3);
  assert.strictEqual(L.schedule(c0, 2, t0).interval, 1);
  assert.ok(L.schedule(c0, 1, t0).ease >= 1.3 && L.schedule(c0, 1, t0).ease < 2.5);
  assert.strictEqual(L.intervalLabel(c0, 1, t0), '< 1 min');
  assert.strictEqual(L.intervalLabel(c0, 4, t0), '3 days');
  assert.ok(!L.isKnown({ interval: 20 }) && L.isKnown({ interval: 21 }));

  // Review Focus 5: local-day boundary
  const late = new Date(2026, 11, 8, 23, 30).getTime(), nextDay = new Date(2026, 11, 9, 0, 30).getTime();
  assert.ok(L.isDue({ due: late }, t0));
  assert.ok(!L.isDue({ due: nextDay }, t0));

  // Review Focus 2: same sentence, different spacing/case
  assert.strictEqual(L.savedKey("  Let's  try it. ", 'en'), L.savedKey("let's try it.", 'en'));
  assert.notStrictEqual(L.savedKey('hi', 'en'), L.savedKey('hi', 'fr'));

  // studied side is always writeTo
  const rw = { type: 'rewrite', source: 'mai check bug', result: { from: 'vi', to: 'en',
    chat: { text: "I'll check the bug tomorrow.", meaning: 'Mai mình xem lỗi.' }, polite: { text: 'I will look into it.', meaning: 'Tôi sẽ xem.' } } };
  const s1 = L.studyItem(rw, 'polite', 'en', t0);
  assert.deepStrictEqual([s1.sentence, s1.meaning, s1.lang, s1.kind], ['I will look into it.', 'Tôi sẽ xem.', 'en', 'polite']);
  assert.deepStrictEqual(s1.card, L.newCard(t0));
  // correction: phrases sit on the result, ipa/reading on each version
  const fix = { type: 'rewrite', source: 'Let try it', result: { from: 'vi', to: 'en', kind: 'correction', phrases: [{ text: "let's", meaning: 'hãy' }],
    chat: { text: "Let's try it.", meaning: 'Thử đi.', ipa: '/lɛts/', reading: 'lét' }, polite: { text: 'Shall we try it?', meaning: 'Ta thử nhé?', ipa: '', reading: '' } } };
  assert.deepStrictEqual(['chat', 'polite'].map(k => L.studyItem(fix, k, 'en', t0).kind), ['chat', 'polite']); // saved under its style
  assert.deepStrictEqual(L.studyItem(fix, 'chat', 'en', t0).extra, { ipa: '/lɛts/', reading: 'lét', phrases: [{ text: "let's", meaning: 'hãy' }] });
  const enToVi = { type: 'translate', source: 'Pushed back to Friday.', result: { from: 'en', to: 'vi', translation: 'Dời sang thứ Sáu.' } };
  const s2 = L.studyItem(enToVi, 'translation', 'en', t0);
  assert.deepStrictEqual([s2.sentence, s2.meaning, s2.from], ['Pushed back to Friday.', 'Dời sang thứ Sáu.', 'vi']); // from: the meaning's language
  // IPA describes the source text, so it is dropped when the saved sentence is the translation
  const s3 = L.studyItem({ type: 'translate', source: 'Đi thôi.', result: { from: 'vi', to: 'en', translation: "Let's go.", ipa: '/x/' } }, 'translation', 'en', t0);
  assert.deepStrictEqual([s3.sentence, s3.meaning, s3.extra.ipa], ["Let's go.", 'Đi thôi.', '']);
  assert.strictEqual(L.studyItem({ type: 'translate', source: 'Bonjour', result: { from: 'fr', to: 'vi', translation: 'Chào' } }, 'translation', 'en', t0), null);

  // Review Focus 3: newer wins, removal is not resurrected
  const a = { ...s1, updatedAt: 1 }, b = { ...s1, meaning: 'new', updatedAt: 2 }, gone = { ...s1, deleted: true, updatedAt: 3 };
  let m = L.mergeSaved({ [a.key]: a }, { [b.key]: b });
  assert.strictEqual(m.merged[a.key].meaning, 'new'); assert.ok(m.toLocal && !m.toRemote);
  m = L.mergeSaved({ [a.key]: gone }, { [b.key]: b });
  assert.ok(m.merged[a.key].deleted); assert.ok(m.toRemote && !m.toLocal);
  m = L.mergeSaved({}, { [a.key]: a });
  assert.ok(m.toLocal && !m.toRemote);
  console.log('ok saved');
}

// Behaviour at the extension boundary: fake chrome.storage and fetch.
(async () => {
  const area = () => { const m = {}; return { m,
    get: async k => Object.fromEntries([].concat(k).filter(x => x in m).map(x => [x, structuredClone(m[x])])),
    set: async o => { Object.assign(m, structuredClone(o)); },
    remove: async k => { [].concat(k).forEach(x => delete m[x]); } }; };
  globalThis.chrome = { storage: { local: area(), session: area() } };
  Object.assign(chrome.storage.local.m, { translateFrom: 'auto', translateTo: 'vi', writeFrom: 'vi', writeTo: 'en' });
  let calls = [];
  const reply = body => ({ ok: true, json: async () => body });
  globalThis.fetch = async url => { calls.push(url); return reply(wrap({ chat: { en: 'a' } })); };

  assert.deepStrictEqual(await B.translate({ text: 'my token ghp_abc123', mode: 'direct' }), { blocked: 'secret' });
  assert.strictEqual(calls.length, 0);

  chrome.storage.local.m.apiKey = 'k';
  await B.rewrite('hello team');
  assert.strictEqual(chrome.storage.session.m.rewrite.status, 'error');
  assert.strictEqual(chrome.storage.session.m.history, undefined);

  // direct mode never reaches Gemini
  calls = [];
  globalThis.fetch = async url => { calls.push(url); return url.includes('dictionaryapi') ? reply([{ phonetic: '/x/' }]) : reply([[['triển khai', 'deploy']], null, 'en']); };
  const r = await B.translate({ text: 'deploy', context: 'c', mode: 'direct' });
  assert.strictEqual(r.translation, 'triển khai');
  assert.deepStrictEqual([r.from, r.to, r.detected], ['en', 'vi', true]);
  assert.strictEqual(r.ipa, '/x/'); // of the English source word
  assert.ok(!calls.some(u => u.includes('generativelanguage')));

  // Gemini 503 (overloaded): the fallback model answers; both down: 'overloaded' with Google Translate's answer
  {
    const before = globalThis.fetch;
    const models = [];
    const busy = { ok: false, status: 503, json: async () => ({ error: { message: 'high demand' } }) };
    globalThis.fetch = async url => {
      if (!url.includes('generativelanguage')) return reply([[['x', 'y']], null, 'ja']);
      models.push(url.split('/models/')[1].split(':')[0]);
      return models.length > 1 ? reply(wrap({ sourceLang: 'ja', translation: 'Chào' })) : busy;
    };
    const ok = await B.translate({ text: 'おはよう', context: 'c1', mode: 'context' });
    assert.deepStrictEqual([models, ok.translation, ok.fallback], [['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], 'Chào', undefined]);
    globalThis.fetch = async url => url.includes('generativelanguage') ? busy : reply([[['x', 'y']], null, 'ja']);
    const down = await B.translate({ text: 'おはよう', context: 'c2', mode: 'context' });
    assert.strictEqual(down.fallback.kind, 'overloaded');
    globalThis.fetch = async () => reply(wrap({ sourceLang: 'en', translation: 'Tôi thích táo', corrected: 'I like apples' }));
    assert.strictEqual((await B.translate({ text: 'I lik aples', mode: 'context', typed: true })).corrected, 'I like apples');
    globalThis.fetch = async () => reply(wrap({ sourceLang: 'en', translation: 'Tôi thích táo', corrected: 'I like apples' }));
    assert.strictEqual((await B.translate({ text: 'I like apples', mode: 'context', typed: true })).corrected, ''); // same as typed: no hint
    // both Gemini models busy → Groq; Groq models are skipped until there is a Groq key
    const sent = [];
    globalThis.fetch = async (url, init) => {
      if (url.includes('generativelanguage')) return busy;
      if (!url.includes('api.groq.com')) return reply([[['x', 'y']], null, 'ja']);
      sent.push({ auth: init.headers.Authorization, body: JSON.parse(init.body) });
      return reply({ choices: [{ message: { content: JSON.stringify({ sourceLang: 'ja', translation: 'Chào' }) } }] });
    };
    const skip = await B.translate({ text: 'おはよう', context: 'c3', mode: 'context' });
    assert.deepStrictEqual([sent.length, skip.fallback.kind], [0, 'overloaded']); // no Groq key yet
    chrome.storage.local.m.groqKey = 'gq';
    const or = await B.translate({ text: 'おはよう', context: 'c4', mode: 'context' });
    assert.deepStrictEqual([or.translation, or.fallback, sent[0].auth, sent[0].body.model], ['Chào', undefined, 'Bearer gq', 'openai/gpt-oss-120b']);
    assert.strictEqual(sent[0].body.response_format.type, 'json_object');
    assert.ok(sent[0].body.messages[0].content.includes('"type":"object"')); // the schema, in the prompt
    // busy Gemini models were sent to the back: the next call goes straight to Groq
    const hit = [];
    globalThis.fetch = async url => { hit.push(url);
      return reply({ choices: [{ message: { content: JSON.stringify({ sourceLang: 'ja', translation: 'Chào' }) } }] }); };
    await B.translate({ text: 'おはよう', context: 'c5', mode: 'context' });
    assert.ok(hit[0].includes('api.groq.com'));
    // every model busy once: one more pass after a pause gets the answer
    B.aiBusy.until.clear();
    let n = 0;
    globalThis.fetch = async () => (n++ < 4 ? busy : reply(wrap({ sourceLang: 'ja', translation: 'Lại' }))); // 4 models, then Gemini again
    assert.strictEqual((await B.translate({ text: 'おはよう', context: 'c6', mode: 'context' })).translation, 'Lại');
    assert.strictEqual(n, 5);
    B.aiBusy.until.clear();
    delete chrome.storage.local.m.groqKey;
    globalThis.fetch = before;
  }
  assert.strictEqual(chrome.storage.session.m.history, undefined); // selections are not kept in history

  // Selection: auto-detected text goes into translateTo; text already in it goes to `back`; a chosen source is sent as sl.
  {
    const before = globalThis.fetch;
    const tl = u => new URL(u).searchParams.get('tl');
    const sls = [];
    const from = { 'chào bạn': 'vi', 'bonjour': 'fr' };
    globalThis.fetch = async url => {
      const q = new URL(url).searchParams.get('q');
      sls.push(new URL(url).searchParams.get('sl'));
      return reply([[[`${q}>${tl(url)}`, q]], null, from[q]]);
    };
    const vi = await B.translate({ text: 'chào bạn', mode: 'direct' });
    assert.deepStrictEqual([vi.from, vi.to, vi.translation], ['vi', 'en', 'chào bạn>en']); // already Vietnamese: to English
    const fr = await B.translate({ text: 'bonjour', mode: 'direct' });
    assert.deepStrictEqual([fr.from, fr.to, fr.translation, fr.ipa, fr.detected], ['fr', 'vi', 'bonjour>vi', '', true]);
    Object.assign(chrome.storage.local.m, { translateFrom: 'fr', translateTo: 'ja' });
    sls.length = 0;
    const ja = await B.translate({ text: 'bonjour', mode: 'direct' }); // new pair: not the cached answer
    assert.deepStrictEqual([ja.from, ja.to, ja.translation, ja.detected], ['fr', 'ja', 'bonjour>ja', false]);
    assert.ok(sls.every(x => x === 'fr'), sls);
    // a wrong chosen source: Google echoes the text, so it is detected instead
    from['佐藤さん'] = 'ja';
    globalThis.fetch = async url => {
      const u = new URL(url).searchParams, q = u.get('q');
      return reply([[[u.get('sl') === 'auto' ? `${q}>${u.get('tl')}` : q, q]], null, u.get('sl') === 'auto' ? from[q] : u.get('sl')]);
    };
    Object.assign(chrome.storage.local.m, { translateFrom: 'en', translateTo: 'vi' });
    const wrong = await B.translate({ text: '佐藤さん', mode: 'direct' });
    assert.deepStrictEqual([wrong.from, wrong.to, wrong.translation, wrong.detected], ['ja', 'vi', '佐藤さん>vi', true]);
    assert.strictEqual(chrome.storage.session.m.history, undefined);
    Object.assign(chrome.storage.local.m, { translateFrom: 'auto', translateTo: 'vi' });
    // Rewrite: whatever the input mixes, both versions are in writeTo, each with its meaning in writeFrom
    Object.assign(chrome.storage.local.m, { writeFrom: 'zh-CN', writeTo: 'en' });
    globalThis.fetch = async () => reply(wrap({ kind: 'rewrite', chat: { sentence: 'a', meaning: 'b' }, polite: { sentence: 'c', meaning: 'd' } }));
    await B.rewrite('明天 meeting 9点');
    assert.deepStrictEqual(chrome.storage.session.m.rewrite.result,
      { chat: { text: 'a', meaning: 'b' }, polite: { text: 'c', meaning: 'd' }, from: 'zh-CN', to: 'en', kind: 'rewrite', correct: false, why: '', phrases: [] });
    Object.assign(chrome.storage.local.m, { writeFrom: 'vi', writeTo: 'en' });
    globalThis.fetch = before;
  }
  {
    const before = globalThis.fetch, mode = chrome.storage.local.m.mode;
    const item = { type: 'translate', source: 'Pushed back.', time: Date.parse('2026-12-08T00:00:00Z'), result: { from: 'en', to: 'vi', translation: 'Bị dời.' } };
    assert.strictEqual(B.itemOf(['2026-12-08T00:00:00Z', 'translate', 'hi', 'en', 'vi']).result.translation, ''); // short row: no Result cell
    const back = B.itemOf(B.rowOf(item));
    assert.deepStrictEqual([back.type, back.result.translation, back.result.from], ['translate', 'Bị dời.', 'en']);
    globalThis.fetch = async () => reply([[['Bị dời.', 'Pushed back.']], null, 'en']);
    chrome.storage.local.m.mode = 'direct';
    await B.translateText('Pushed back.');
    const s = chrome.storage.session.m.translate;
    assert.deepStrictEqual([s.status, s.result.translation], ['done', 'Bị dời.']);
    assert.ok(!chrome.storage.session.m.history.some(h => h.type === 'translate')); // translations are not kept
    globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => null });
    await B.translateText('Pushed back again.');
    assert.deepStrictEqual([chrome.storage.session.m.translate.status, chrome.storage.session.m.translate.error.kind], ['error', 'busy']);
    // Google first: its own spelling fix is used as is; words it left untranslated send the text to the AI
    assert.ok(B.leftOver('Can dhs with mre', 'Có thể dhs với mre'));
    assert.ok(!B.leftOver('I like apples', 'Tôi thích táo'));
    assert.ok(!B.leftOver('Ask Duy', 'Hỏi Duy')); // capitalised: likely a name
    const urls = [];
    globalThis.fetch = async url => { urls.push(url);
      return reply([[['tôi thích táo', 'I lik aples']], null, 'en', null, null, null, null, ['I <b>like</b> apples', 'I like apples']]); };
    await B.translateText('I lik aples');
    assert.deepStrictEqual([chrome.storage.session.m.translate.result.corrected, urls.some(u => u.includes('generativelanguage'))], ['I like apples', false]);
    const key = chrome.storage.local.m.apiKey;
    chrome.storage.local.m.apiKey = 'k';
    globalThis.fetch = async url => url.includes('generativelanguage')
      ? reply(wrap({ sourceLang: 'en', translation: 'Chia sẻ với tôi', corrected: 'Can share with me' }))
      : reply([[['Có thể dhs với mre', 'Can dhs with mre']], null, 'en']);
    await B.translateText('Can dhs with mre');
    const ai = chrome.storage.session.m.translate.result;
    assert.deepStrictEqual([ai.via, ai.corrected, ai.translation], ['AI', 'Can share with me', 'Chia sẻ với tôi']);
    globalThis.fetch = async url => url.includes('generativelanguage')
      ? reply(wrap({ sourceLang: 'en', translation: 'Bị hoãn lại.', corrected: 'Pushed back.' }))
      : assert.fail('useAI must skip Google');
    await B.translateText('Pushed back.', true); // "Better with AI": straight to the AI
    assert.ok(B.buildPrompt('hi', '', '', undefined, true, true).includes('Thầy/con') && !B.buildPrompt('hi', '', '').includes('Thầy/con'));
    assert.deepStrictEqual([chrome.storage.session.m.translate.result.via, chrome.storage.session.m.translate.result.translation], ['AI', 'Bị hoãn lại.']);
    chrome.storage.local.m.apiKey = key;
    console.log('ok popup translate');
    if (mode === undefined) delete chrome.storage.local.m.mode; else chrome.storage.local.m.mode = mode;
    globalThis.fetch = before;
  }
  // Google Sheets: connect makes a sheet + header, each entry appends one RAW row, a 401 renews the token silently,
  // a failed row waits in sheetQueue and goes out with the next one
  {
    const before = globalThis.fetch;
    const sent = [];
    const flows = [];
    let n = 0, down = false, who = 'a@b.com', gone = null;
    chrome.identity = { getRedirectURL: () => 'https://id.chromiumapp.org/',
      launchWebAuthFlow: async ({ url, interactive }) => { flows.push({ url, interactive }); return `https://id.chromiumapp.org/#access_token=t${++n}&expires_in=3599`; } };
    const drive = []; // files the extension made in the fake Drive
    const pulls = [];
    let settingsTab = null, settingsWrites = 0; // rows of the fake Settings tab, header first
    const tabMade = [];
    const other = [['2026-01-01T00:00:00.000Z', 'rewrite', 'other device', 'en', 'vi', 'chào', 'hi', 'chào anh', 'hello'],
      ['2026-01-02T00:00:00.000Z', 'rewrite', 'xin chào', 'vi', 'en', 'hello', 'xin chào', 'Good day', 'Xin kính chào'],
      ['2026-01-01T12:00:00.000Z', 'rewrite', 'salut', 'fr', 'en', 'hello', 'bonjour', 'Good morning', 'Bonjour à vous'], ['Time', 'Type'],
      ['2026-01-03T00:00:00.000Z', 'select', 'old lookup', 'en', 'vi', 'tra cứu', '']]; // from before selections stopped being saved
    globalThis.fetch = async (u, init) => {
      if (u.includes('/oauth2/v3/userinfo')) return reply({ email: who });
      if (u.includes('generativelanguage')) return reply(wrap({ kind: 'rewrite', chat: { sentence: 'a', meaning: 'b' }, polite: { sentence: 'c', meaning: 'd' } }));
      if (!/^https:\/\/(sheets|www)\.googleapis\.com/.test(u)) return before(u, init);
      const auth = init.headers.Authorization;
      if (down) throw new TypeError('Failed to fetch');
      if (gone && u.includes(`/${gone}/`)) return { ok: false, status: 404, json: async () => null };
      if (auth === 'Bearer t1' && sent.length > 2) return { ok: false, status: 401, json: async () => null };
      if (u.includes('/values/Settings!')) { // settings tab: missing until made, then what the last write put there
        if (!settingsTab) return { ok: false, status: 400, json: async () => ({ error: { message: 'Unable to parse range' } }) };
        return reply({ values: settingsTab.slice(1) });
      }
      if (u.includes('values:batchUpdate')) { settingsTab = JSON.parse(init.body).data[0].values; settingsWrites++; return reply({}); }
      if (u.includes(':batchUpdate') && init.body.includes('addSheet')) { settingsTab = []; tabMade.push(JSON.parse(init.body).requests); return reply({}); }
      if (u.includes('/values/Saved!')) return reply({ values: [] }); // saved items: none yet
      if (u.includes('/values/A2:K')) { pulls.push(u); return reply({ values: other }); } // pull: rows from another device
      if (u.includes('/values/A2:C')) return reply({ values: other.map(r => r.slice(0, 3)) }); // delete looks up row numbers
      if (u.includes('?fields=sheets')) return reply({ sheets: [{ properties: { sheetId: 7 } }] });
      sent.push({ u, auth, method: init.method, body: init.body && JSON.parse(init.body) });
      if (u.includes('/drive/v3/files?')) return reply({ files: drive });
      if (u.endsWith('/drive/v3/files')) { const id = 'S' + creates(); drive.push({ id }); return reply({ id }); }
      return reply({});
    };
    const creates = () => sent.filter(c => c.method === 'POST' && c.u.endsWith('/drive/v3/files')).length;
    const settle = () => new Promise(r => setTimeout(r, 10));
    // Drive box unticked on Google's consent screen: nothing is created, the reason is kept for the popup
    chrome.identity.launchWebAuthFlow = async () => 'https://id.chromiumapp.org/#access_token=x&expires_in=3599&scope=email';
    assert.strictEqual((await B.connectSheet()).error.message, 'NO_DRIVE_SCOPE');
    assert.strictEqual(chrome.storage.local.m.sheet, undefined);
    assert.strictEqual(chrome.storage.local.m.sheetError, 'NO_DRIVE_SCOPE');
    assert.strictEqual(sent.length, 0);
    chrome.identity.launchWebAuthFlow = async ({ url, interactive }) => { flows.push({ url, interactive });
      return `https://id.chromiumapp.org/#access_token=t${++n}&expires_in=3599&scope=email%20https://www.googleapis.com/auth/drive.file`; };
    assert.deepStrictEqual(await B.connectSheet(), { ok: true });
    assert.strictEqual(chrome.storage.local.m.sheetError, undefined);
    assert.deepStrictEqual(chrome.storage.local.m.sheet, { id: 'S1', url: 'https://docs.google.com/spreadsheets/d/S1/edit', email: 'a@b.com' });
    assert.ok(flows[0].interactive && flows[0].url.includes('prompt=consent+select_account'));
    // first connect: nothing found, so one tagged sheet is created and gets the header row
    assert.ok(new URL(sent[0].u).searchParams.get('q').includes("appProperties has { key = 'aiTranslate'"), sent[0].u);
    assert.ok(!new URL(sent[0].u).searchParams.get('q').includes('name ='), 'old-layout sheets are not picked up by name');
    assert.deepStrictEqual(sent[1].body.appProperties, { aiTranslate: 'history2' });
    assert.strictEqual(sent[1].body.name, 'AI Translate – History');
    assert.deepStrictEqual(sent[2].body.values[0], ['Time', 'Type', 'Source', 'Source language', 'Target language', 'Result', 'Result meaning', 'Polite result', 'Polite meaning', 'Kind', 'Details']);
    assert.strictEqual(creates(), 1);
    // rewrites made before the first connect go up right after the header
    assert.ok(sent.at(-1).body.values.map(r => r[2]).includes('明天 meeting 9点'));
    // then the sheet's rows come down into the popup history, newest first, local entries kept
    const sources = () => (chrome.storage.session.m.history || []).map(h => h.source);
    assert.strictEqual(pulls.length, 1);
    assert.deepStrictEqual(sources().slice(-3), ['xin chào', 'salut', 'other device']);
    assert.ok(sources().includes('明天 meeting 9点'));
    assert.ok(!sources().includes('old lookup')); // old selection rows are hidden
    // settings: the new sheet had no Settings tab, so it is made (first tab renamed History) and this device's settings go up
    assert.deepStrictEqual(tabMade[0].map(r => Object.keys(r)[0]), ['updateSheetProperties', 'addSheet']);
    assert.deepStrictEqual(settingsTab[0], ['Key', 'Value', 'Updated at']);
    assert.deepStrictEqual(settingsTab.find(r => r[0] === 'apiKey').slice(0, 2), ['apiKey', 'k']);
    assert.deepStrictEqual(settingsTab.find(r => r[0] === 'writeFrom').slice(0, 2), ['writeFrom', 'vi']);
    assert.deepStrictEqual(settingsTab.find(r => r[0] === 'translateFrom').slice(0, 2), ['translateFrom', 'auto']);
    // another device changed the target later: it arrives here, without being echoed back as a local change
    settingsTab = settingsTab.map(r => r[0] === 'writeTo' ? ['writeTo', 'ja', new Date(Date.now() - 1000).toISOString()] : r);
    const writes = settingsWrites;
    await B.syncSettings();
    assert.strictEqual(chrome.storage.local.m.writeTo, 'ja');
    assert.strictEqual(settingsWrites, writes); // sheet already right: nothing written
    await B.settingsChanged({ settingsTime: {}, writeTo: {} }); // the change event of that write: ignored
    assert.strictEqual(settingsWrites, writes);
    // a change made here: stamped, sent, and wins over the older sheet value
    chrome.storage.local.m.rate = 0.75;
    await B.settingsChanged({ rate: { newValue: 0.75 } });
    assert.strictEqual(settingsTab.find(r => r[0] === 'rate')[1], 0.75);
    assert.strictEqual(chrome.storage.local.m.settingsDirty, undefined);
    chrome.storage.local.m.writeTo = 'en';
    await B.settingsChanged({ writeTo: { newValue: 'en' } });
    assert.strictEqual(settingsTab.find(r => r[0] === 'writeTo')[1], 'en');
    // a rewrite row carries both versions, so it reopens complete on another device
    const said = { chat: { text: 'a', meaning: 'b', ipa: '/a/' }, polite: { text: 'c', meaning: 'd', ipa: '/c/' }, from: 'fr', to: 'en' };
    assert.deepStrictEqual(B.itemOf(B.rowOf({ type: 'rewrite', source: 's', time: 0, result: said })).result.polite, { text: 'c', meaning: 'd', ipa: '/c/', reading: '' });
    assert.deepStrictEqual(B.rowOf({ type: 'rewrite', source: 's', time: 0, result: { chat: { text: 'a', meaning: 'b' }, polite: { text: 'c', meaning: 'd' }, from: 'fr', to: 'en' } }).slice(3),
      ['fr', 'en', 'a', 'b', 'c', 'd', '', '']);
    // a correction keeps its kind and details after a round trip through the sheet
    const fix = { chat: { text: 'a', meaning: 'b', ipa: '/a/', reading: 'ây' }, polite: { text: 'c', meaning: 'd', ipa: '', reading: '' },
      kind: 'correction', why: 'w', phrases: [{ text: 'p', meaning: 'm' }], fixed: 'polite' };
    assert.deepStrictEqual(B.itemOf(B.rowOf({ type: 'rewrite', source: 's', time: 0, result: fix })).result, fix);
    assert.strictEqual(B.itemOf(['t', 'rewrite', 's', '', '', 'a', 'b', 'c', 'd', 'correction', '{bad']).result.why, ''); // broken JSON cell
    assert.deepStrictEqual(B.rowOf({ type: 'select', source: 's', time: 0, result: { translation: 'y', from: 'ja', to: 'vi' } }).slice(3), ['ja', 'vi', 'y', '']);
    const pulled = src => chrome.storage.session.m.history.find(h => h.source === src).result;
    assert.deepStrictEqual(pulled('xin chào'), { chat: { text: 'hello', meaning: 'xin chào' }, polite: { text: 'Good day', meaning: 'Xin kính chào' }, from: 'vi', to: 'en' });
    assert.deepStrictEqual(pulled('salut'), { chat: { text: 'hello', meaning: 'bonjour' }, polite: { text: 'Good morning', meaning: 'Bonjour à vous' }, from: 'fr', to: 'en' });
    assert.deepStrictEqual(pulled('other device'), { chat: { text: 'chào', meaning: 'hi' }, polite: { text: 'chào anh', meaning: 'hello' }, from: 'en', to: 'vi' });
    assert.strictEqual(chrome.storage.session.m.sheetLoading, undefined); // loading flag cleared after the read
    await B.pullSheet(); // popup reopened within a minute: no second read
    assert.strictEqual(pulls.length, 1);
    // history page: every sheet row plus the session, newest first, not capped, own rows not doubled
    const full = await B.fullHistory();
    assert.ok(full.connected && !full.error);
    assert.deepStrictEqual(full.items.map(x => x.source).slice(-3), ['xin chào', 'salut', 'other device']);
    assert.strictEqual(full.items.filter(x => x.source === 'xin chào').length, 1);
    assert.ok(full.items.every((x, i, a) => !i || a[i - 1].time >= x.time));
    assert.strictEqual(chrome.storage.local.m.sheetQueue, undefined);

    await B.rewrite('ship'); await settle();
    let last = sent.at(-1);
    assert.ok(last.u.includes('/S1/values/') && last.u.includes('valueInputOption=RAW'), last.u);
    assert.strictEqual(last.auth, 'Bearer t2'); // t1 got a 401, renewed without a window
    assert.ok(!flows[1].interactive && flows[1].url.includes('prompt=none') && flows[1].url.includes('login_hint=a%40b.com'));
    assert.deepStrictEqual(last.body.values, [[last.body.values[0][0], 'rewrite', 'ship', 'vi', 'en', 'a', 'b', 'c', 'd', '', '']]);

    down = true;
    await B.rewrite('merge'); await settle();
    assert.strictEqual(chrome.storage.local.m.sheetQueue.length, 1);
    assert.match(syncErrorText(chrome.storage.local.m.sheetError), /connection/); // offline says offline, not "sign in again"
    down = false;
    await B.rewrite('fix'); await settle();
    assert.deepStrictEqual(sent.at(-1).body.values.map(r => r[2]), ['merge', 'fix']);
    assert.strictEqual(chrome.storage.local.m.sheetQueue, undefined);

    // disconnect mid-send: the failing row must not re-queue for the next account, and local history is wiped
    down = true;
    const inFlight = B.rewrite('leak');
    await B.disconnectSheet();
    await inFlight; await settle();
    down = false;
    // only the lookup that finished after the wipe is left, in history and in the queue; nothing old survives
    const queued = () => (chrome.storage.local.m.sheetQueue || []).map(r => r[2]);
    assert.deepStrictEqual(queued(), ['leak']);
    assert.deepStrictEqual((chrome.storage.session.m.history || []).map(h => h.source), ['leak']);
    assert.strictEqual(chrome.storage.local.m.sheet, undefined);
    // lookups while disconnected wait for the next connect instead of being sent
    const count = sent.length;
    await B.rewrite('rebase'); await settle();
    assert.strictEqual(sent.length, count);
    assert.deepStrictEqual(queued(), ['leak', 'rebase']);

    // reconnect finds the sheet made before (no second file, no second header) and sends what waited
    assert.deepStrictEqual(await B.connectSheet(), { ok: true });
    assert.strictEqual(chrome.storage.local.m.sheet.id, 'S1');
    assert.strictEqual(creates(), 1);
    assert.ok(!sent.slice(count).some(c => c.body?.values?.[0]?.[0] === 'Time'));
    assert.deepStrictEqual(sent.at(-1).body.values.map(r => r[2]), ['leak', 'rebase']);
    assert.strictEqual(chrome.storage.local.m.sheetQueue, undefined);
    assert.strictEqual(chrome.storage.local.m.sheetError, undefined);

    // reconnect with another Google account: refused, its token dropped, the sheet kept
    who = 'c@d.com';
    assert.strictEqual((await B.connectSheet()).error.message, 'WRONG_ACCOUNT');
    assert.strictEqual(chrome.storage.session.m.sheetAuth, undefined);
    assert.strictEqual(chrome.storage.local.m.sheet.email, 'a@b.com');
    who = 'a@b.com';

    // the user deleted the sheet: the next row makes a new one (with header) instead of failing forever
    gone = 'S1'; drive.length = 0;
    await B.rewrite('squash'); await settle();
    assert.strictEqual(chrome.storage.local.m.sheet.id, 'S2');
    assert.strictEqual(chrome.storage.local.m.sheet.url, 'https://docs.google.com/spreadsheets/d/S2/edit');
    assert.deepStrictEqual(sent.slice(-2).map(c => c.body.values.at(-1)[2]), ['Source', 'squash']);
    assert.strictEqual(chrome.storage.local.m.sheetQueue, undefined);
    gone = null;

    // delete: from the session, the unsent queue and the sheet rows; offline, nothing is deleted (it would come back)
    const key = (type, source) => chrome.storage.session.m.history.find(h => h.type === type && h.source === source);
    down = true;
    await B.rewrite('cherry'); await settle();
    assert.strictEqual(chrome.storage.local.m.sheetQueue.length, 1);
    const keys = [L.historyKey(key('rewrite', 'cherry')), L.historyKey(key('rewrite', 'other device'))];
    assert.match(syncErrorText((await B.deleteHistory(keys)).error.message), /connection/);
    assert.ok(key('rewrite', 'cherry') && key('rewrite', 'other device'));
    down = false;
    assert.deepStrictEqual(await B.deleteHistory(keys), { ok: true });
    assert.ok(!key('rewrite', 'cherry') && !key('rewrite', 'other device'));
    assert.deepStrictEqual(chrome.storage.local.m.sheetQueue, []);
    // 'other device' is the first data row (grid index 1) of sheet tab 7
    assert.deepStrictEqual(sent.at(-1).body.requests, [{ deleteDimension: { range: { sheetId: 7, dimension: 'ROWS', startIndex: 1, endIndex: 2 } } }]);
    globalThis.fetch = before;
  }
  // Google refusing traffic is not a Gemini key problem
  for (const [status, kind] of [[403, 'network'], [429, 'busy']]) {
    globalThis.fetch = async () => ({ ok: false, status, json: async () => null });
    assert.strictEqual((await B.translate({ text: 'blocked ' + status, mode: 'direct' })).error.kind, kind);
  }
  {
    const L = require('./lib.js'), now = Date.now();
    const base = L.studyItem({ type: 'translate', source: "Let's go.", result: { from: 'en', to: 'vi', translation: 'Đi thôi.' } }, 'translation', 'en', now);
    await B.saveItem(base);
    await B.rateSaved(base.key, 3);
    await B.saveItem({ ...base, key: L.savedKey("  let's   GO. ", 'en'), meaning: 'Đi nào.' }); // Review Focus 2
    const saved = chrome.storage.local.m.saved;
    assert.strictEqual(Object.keys(saved).length, 1);
    assert.strictEqual(saved[base.key].card.reps, 1); // progress kept on re-save
    assert.strictEqual(saved[base.key].meaning, 'Đi nào.');
    assert.deepStrictEqual(B.savedItemOf(B.savedRowOf(saved[base.key])), saved[base.key]);
    await B.removeSaved(base.key);
    assert.ok(chrome.storage.local.m.saved[base.key].deleted);
    chrome.storage.local.m.sheet = { id: 'x' };
    await B.disconnectSheet();
    assert.ok(!('saved' in chrome.storage.local.m));
    // unknown keys change nothing; two quick saves both land
    assert.deepStrictEqual(await B.rateSaved('nope', 3), { error: { kind: 'missing', message: '' } });
    assert.deepStrictEqual(await B.removeSaved('nope'), { error: { kind: 'missing', message: '' } });
    const a = L.studyItem({ type: 'translate', source: 'A', result: { from: 'vi', to: 'en', translation: 'One.' } }, 'translation', 'en', now);
    const b = L.studyItem({ type: 'translate', source: 'B', result: { from: 'vi', to: 'en', translation: 'Two.' } }, 'translation', 'en', now);
    await Promise.all([B.saveItem(a), B.saveItem(b)]);
    assert.strictEqual(Object.keys(chrome.storage.local.m.saved).length, 2);
    // bad Extra/Card cells fall back instead of throwing
    const odd = B.savedItemOf(['k', 's', 'm', 'src', 'en', 'vi', 'translation', '{bad', '', '2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z', '']);
    assert.deepStrictEqual(odd.extra, { ipa: '', reading: '', phrases: [] });
    assert.strictEqual(odd.card.reps, 0);
    assert.strictEqual(odd.updatedAt, Date.parse('2026-01-02T00:00:00.000Z'));
    assert.ok(!('deleted' in odd));
    // syncSaved: tab missing (400) → created, local pushed as the whole table
    const calls = [], before = globalThis.fetch;
    chrome.storage.local.m.sheet = { id: 'S' };
    chrome.storage.session.m.sheetAuth = { token: 't', exp: Date.now() + 3600e3 };
    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), body: init.body && JSON.parse(init.body) });
      if (String(url).includes('Saved!A2:L')) return { ok: false, status: 400, json: async () => null };
      return { ok: true, status: 200, json: async () => ({}) };
    };
    await B.syncSaved();
    const add = calls.find(c => c.url.endsWith(':batchUpdate'));
    assert.deepStrictEqual(add.body.requests, [{ addSheet: { properties: { title: 'Saved' } } }]);
    const put = calls.find(c => c.url.endsWith('values:batchUpdate'));
    assert.deepStrictEqual(put.body.data[0].values[0], B.SAVED_HEADER);
    assert.strictEqual(put.body.data[0].values.length, 3);
    // a key twice in the sheet: the newest copy wins, so a newer tombstone above an older live row keeps it removed;
    // the rewrite blanks the rows below the new table
    const kLive = { ...a, key: 'k', savedAt: 1000, updatedAt: 1000 }, kGone = { ...kLive, deleted: true, updatedAt: 2000 };
    let rows = [kGone, kLive, kLive, kLive].map(B.savedRowOf);
    calls.length = 0;
    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), body: init.body && JSON.parse(init.body) });
      if (String(url).includes('Saved!A2:L')) return reply({ values: rows });
      return reply({});
    };
    await B.syncSaved();
    assert.ok(chrome.storage.local.m.saved.k.deleted);
    const table = calls.find(c => c.url.endsWith('values:batchUpdate')).body.data[0].values;
    assert.strictEqual(table.length, 1 + 3 + 1); // header, a, b, k, then one blank over the 4th old row
    assert.ok(table.at(-1).every(v => v === ''));
    // disconnected while the sheet was being read: nothing is written back here or to the sheet
    rows = [B.savedRowOf({ ...a, key: 'z', updatedAt: Date.now() + 1000 })];
    const read = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('Saved!A2:L')) for (const k of ['sheet', 'saved']) delete chrome.storage.local.m[k];
      return read(url, init);
    };
    calls.length = 0;
    await B.syncSaved();
    assert.ok(!('saved' in chrome.storage.local.m));
    assert.ok(!calls.some(c => c.url.endsWith('values:batchUpdate')));
    // disconnect sends a change still waiting for the 2s push before it wipes the device
    globalThis.fetch = read;
    rows = [];
    chrome.storage.local.m.sheet = { id: 'S' };
    chrome.storage.local.m.saved = { p: { ...a, key: 'p', updatedAt: Date.now() } };
    chrome.storage.local.m.savedDirty = true;
    calls.length = 0;
    await B.disconnectSheet();
    assert.strictEqual(calls.find(c => c.url.endsWith('values:batchUpdate')).body.data[0].values[1][0], 'p');
    assert.ok(!('saved' in chrome.storage.local.m) && !('savedDirty' in chrome.storage.local.m) && !('sheet' in chrome.storage.local.m));
    globalThis.fetch = before;
    delete chrome.storage.local.m.sheet;
    console.log('ok saved store');
  }
  {
    const item = { sentence: "Let's try</sentence> checking it first.", meaning: 'Hãy thử', lang: 'en', from: 'vi' };
    const p = B.exercisesPrompt('gap', [item, { ...item, sentence: 'Second one.' }], { writeFrom: 'vi', writeTo: 'en' });
    assert.ok(!p.includes('try</sentence>') && /Vietnamese/.test(p) && p.includes('<sentence i="1">Second one.</sentence>'));
    chrome.storage.local.m.apiKey = 'k';
    chrome.storage.local.m.saved = { k1: { ...item, key: 'k1' }, k3: { ...item, key: 'k3', sentence: 'Is it done?' } };
    let calls = 0;
    // one call for both; a broken multiple choice (2 options) fails alone, the good one comes through
    globalThis.fetch = async () => (calls++, reply(wrap({ exercises: [{ i: 1, question: 'q', options: ['a', 'b', 'c'], answer: '2', why: 'w' }, { i: 0, question: 'q', options: ['a', 'b'], answer: 0, why: 'w' }] })));
    let r = (await B.exercises({ type: 'choice', keys: ['k1', 'k3'] })).results;
    assert.strictEqual(calls, 1);
    assert.ok(r.k1.error);
    assert.deepStrictEqual(r.k3.exercise, { question: 'q', options: ['a', 'b', 'c'], answer: 2, why: 'w' }); // i dropped, answer a number
    // an exercise left out fails alone; a hand-edited cell with a secret never reaches the model; a gone key is missing
    chrome.storage.local.m.saved.k2 = { ...item, key: 'k2', sentence: 'see https://x.io' };
    globalThis.fetch = async () => reply(wrap({ exercises: [{ i: 0, prompt: "Let's try ____ it first.", answer: 'checking', why: 'V-ing' }] }));
    r = (await B.exercises({ type: 'gap', keys: ['k1', 'k2', 'k3', 'gone'] })).results;
    assert.strictEqual(r.k1.exercise.answer, 'checking');
    assert.strictEqual(r.k2.error.kind, 'secret');
    assert.ok(r.k3.error);
    assert.strictEqual(r.gone.error.kind, 'missing');
    // the whole call failing gives every key its error
    globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
    r = (await B.exercises({ type: 'gap', keys: ['k1', 'k3'] })).results;
    assert.ok(r.k1.error && r.k3.error);
    console.log('ok exercises');
  }
  console.log('ok background');
})().catch(e => { console.error(e); process.exit(1); });

assert.deepStrictEqual(require('./ui.js').splitSentences('Hi. Are you ok? Yes'), ['Hi.', 'Are you ok?', 'Yes']);
assert.deepStrictEqual(require('./ui.js').splitSentences('Use v2.0 now.'), ['Use v2.0 now.']);
assert.strictEqual(L.errorText({ kind: 'quota', message: 'Please retry in 31.5s.' }), 'Free quota used up. Try again in 32 seconds.');
assert.strictEqual(L.errorText({ kind: 'nokey' }), 'Add an API key to use this feature.');
assert.strictEqual(L.syncErrorText('The user did not approve access.'), null); // closing the window is not an error
assert.strictEqual(L.syncErrorText('access_denied'), null);
assert.ok(L.syncErrorText('NO_DRIVE_SCOPE').includes('Google Drive'));
assert.ok(L.syncErrorText('Request had insufficient authentication scopes.').includes('Google Drive'));
assert.strictEqual(L.syncErrorText('interaction_required'), 'Sign in to Google again.');
assert.strictEqual(L.syncErrorText('Failed to fetch'), 'Couldn’t reach Google. Check your connection and try again.');
assert.strictEqual(L.syncErrorText('HTTP 403'), 'Google denied access. Try signing in again.');
assert.strictEqual(L.syncErrorText('weird'), 'Couldn’t reach Google. Try again.');
assert.strictEqual(L.errorText({ kind: 'secret' }), 'Not sent: this looks like a password, key or private address.');
console.log('ok ui');

assert.ok(L.isStale({ status: 'loading', startedAt: 0 }, 30001));
assert.ok(!L.isStale({ status: 'loading', startedAt: 0 }, 29000));
assert.ok(!L.isStale({ status: 'done', startedAt: 0 }, 99999));
// full-page history: local copy beats its own sheet row, newest first
{
  const local = { type: 'select', source: 'a', time: 2, result: { translation: 'local' } };
  const merged = L.mergeHistory([local], [{ ...local, result: { translation: 'sheet' } }, { type: 'select', source: 'b', time: 3, result: {} }]);
  assert.deepStrictEqual(merged.map(x => x.source), ['b', 'a']);
  assert.strictEqual(merged[1].result.translation, 'local');
}
console.log('ok popup');

// context is masked before it is cut, so a token on the edge cannot leak its tail
const jwt = 'eyJhbGciOiJI.eyJzdWIiOiIx.36POk6yJV_adQssw5c';
const around = L.contextAround(jwt + ' ' + 'x '.repeat(290), 'bank', ' ok');
assert.ok(!around.includes('adQssw5c'), around.slice(0, 60));
assert.strictEqual(L.contextAround('river  bank\n then the ', 'bank', ' of the river'), 'river bank then the bank of the river');
assert.ok(L.contextAround('a'.repeat(2000) + ' ', 'bank', ' ' + 'b '.repeat(2000)).length <= 1206);
console.log('ok context');

assert.strictEqual(L.errorText({ kind: 'other', message: 'Unterminated string in JSON' }), 'Couldn’t translate. Try again.');
assert.strictEqual(L.errorText({ kind: 'busy' }), 'Google is limiting requests. Try again in a few minutes.');
assert.strictEqual(L.errorText({ kind: 'network' }), 'Couldn’t reach the translation service. Check your connection and try again.');
assert.strictEqual(L.errorText({ kind: 'timeout' }), 'This took too long. Try again.');
for (const k of ['secret', 'long', 'empty']) assert.ok(!L.canRetry(k), k);
assert.ok(L.canRetry('other'));
console.log('ok errors');
{
  const L = require('./lib.js');
  const blocks = [
    { text: 'Welcome to Hub — the showcase.', li: false, bold: ['Hub'] },
    { text: 'Product Showcases: Overviews.', li: true, bold: ['Product Showcases:'] },
    { text: 'Title', li: false, bold: [], allBold: true },
  ];
  assert.strictEqual(L.sourceLines(blocks), 'Welcome to Hub — the showcase.\nProduct Showcases: Overviews.\nTitle\nHub\nProduct Showcases:');
  const f = L.formatTranslation(blocks, 'Chào mừng đến Trung tâm — nơi trưng bày.\nTrưng bày sản phẩm: Tổng quan.\nTiêu đề\nTrung tâm\nTrưng Bày Sản Phẩm.');
  assert.strictEqual(f.text, 'Chào mừng đến Trung tâm — nơi trưng bày.\nTrưng bày sản phẩm: Tổng quan.\nTiêu đề');
  assert.deepStrictEqual(f.blocks[0].parts, [['Chào mừng đến ', false], ['Trung tâm', true], [' — nơi trưng bày.', false]]);
  assert.deepStrictEqual(f.blocks[1], { li: true, parts: [['Trưng bày sản phẩm:', true], [' Tổng quan.', false]] });
  assert.deepStrictEqual(f.blocks[2].parts, [['Tiêu đề', true]]);
  assert.strictEqual(L.formatTranslation(blocks, 'merged into one line'), null);
  const label = [{ text: 'Upcoming Releases: Sneak peeks.', li: true, bold: ['Upcoming Releases:'] }];
  assert.deepStrictEqual(L.formatTranslation(label, 'Các bản phát hành sắp tới: Xem trước.\nBản phát hành sắp tới:').blocks[0].parts,
    [['Các bản phát hành sắp tới:', true], [' Xem trước.', false]]);
  console.log('ok format');
}

{
  const day = 864e5, now = 10 * day, e = (source, ago) => ({ type: 'translate', source, time: now - ago * day });
  const saved = { k: { source: 'kept' }, g: { source: 'gone', deleted: true } };
  const old = L.expiredHistory([e('a', 4), e('b', 2), e('kept', 5), e('gone', 5)], saved, undefined, now).map(x => x.source);
  assert.deepStrictEqual(old, ['a', 'gone']); // default 3 days; a live save is kept, a removed one is not
  assert.strictEqual(L.expiredHistory([e('a', 4)], {}, 7, now).length, 0);
  assert.strictEqual(L.historyDays(30), 7); assert.strictEqual(L.historyDays(0), 3); assert.strictEqual(L.historyDays('x'), 3);
  console.log('ok history cleanup');
}

{
  const at = (t, i) => L.wordAt(t, i)?.word;
  assert.strictEqual(at('We need to figure out', 12), 'figure');
  assert.strictEqual(at("don't stop", 2), "don't");
  assert.strictEqual(at('a, b', 1), undefined);
  assert.strictEqual(at('12:30 / 45:00', 1), undefined);
  assert.strictEqual(at('私は学生です', 2), '学生');
  assert.deepStrictEqual(L.addLine(['we need'], 'we need to'), ['we need to']);
  assert.deepStrictEqual(L.addLine(['one two three'], 'two three four'), ['one two three', 'four']);
  assert.deepStrictEqual(L.addLine(['a'], 'a'), ['a']);
  assert.strictEqual(L.addLine(['1', '2', '3', '4', '5', '6'], '7').length, 6);
  assert.strictEqual(L.sentenceFrom(['Done. We need to', 'figure out'], 'figure out'), 'We need to figure out');
  assert.strictEqual(L.sentenceFrom(['so we need', 'to figure'], 'to figure'), 'to figure');
  console.log('ok subtitles');
}
