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
assert.strictEqual(L.maskSecrets('mail a@b.com now'), 'mail [ẩn] now');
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
console.log('ok lib');

// Behaviour at the extension boundary: fake chrome.storage and fetch.
(async () => {
  const area = () => { const m = {}; return { m,
    get: async k => Object.fromEntries([].concat(k).filter(x => x in m).map(x => [x, structuredClone(m[x])])),
    set: async o => { Object.assign(m, structuredClone(o)); } }; };
  globalThis.chrome = { storage: { local: area(), session: area() } };
  let calls = [];
  const reply = body => ({ ok: true, json: async () => body });
  globalThis.fetch = async url => { calls.push(url); return reply(wrap({ chat: { en: 'a' } })); };

  assert.deepStrictEqual(await B.translate({ text: 'my token ghp_abc123', mode: 'direct' }), { blocked: 'secret' });
  assert.strictEqual(calls.length, 0);

  chrome.storage.local.m.apiKey = 'k';
  await B.rewrite('hello team');
  assert.strictEqual(chrome.storage.session.m.rewrite.status, 'error');
  assert.strictEqual(chrome.storage.session.m.history, undefined);

  // context without consent never reaches Gemini
  calls = [];
  globalThis.fetch = async url => { calls.push(url); return url.includes('dictionaryapi') ? reply([{ phonetic: '/x/' }]) : reply([[['triển khai', 'deploy']], null, 'en']); };
  const r = await B.translate({ text: 'deploy', context: 'c', mode: 'context' });
  assert.strictEqual(r.translation, 'triển khai');
  assert.strictEqual(r.english, 'deploy');
  assert.strictEqual(r.ipa, '/x/');
  assert.ok(!calls.some(u => u.includes('generativelanguage')));
  assert.strictEqual(chrome.storage.session.m.history[0].source, 'deploy');
  // Google refusing traffic is not a Gemini key problem
  for (const [status, kind] of [[403, 'network'], [429, 'busy']]) {
    globalThis.fetch = async () => ({ ok: false, status, json: async () => null });
    assert.strictEqual((await B.translate({ text: 'blocked ' + status, mode: 'direct' })).error.kind, kind);
  }
  console.log('ok background');
})().catch(e => { console.error(e); process.exit(1); });

assert.deepStrictEqual(require('./ui.js').splitSentences('Hi. Are you ok? Yes'), ['Hi.', 'Are you ok?', 'Yes']);
assert.deepStrictEqual(require('./ui.js').splitSentences('Use v2.0 now.'), ['Use v2.0 now.']);
assert.strictEqual(L.errorText({ kind: 'quota', message: 'Please retry in 31.5s.' }), 'Hết lượt miễn phí, thử lại sau 32 giây.');
assert.strictEqual(L.errorText({ kind: 'nokey' }), 'Nhập key Gemini để dùng tính năng này.');
assert.strictEqual(L.errorText({ kind: 'secret' }), 'Không gửi: đoạn này giống mật khẩu, key hoặc địa chỉ riêng.');
console.log('ok ui');

assert.ok(L.isStale({ status: 'loading', startedAt: 0 }, 30001));
assert.ok(!L.isStale({ status: 'loading', startedAt: 0 }, 29000));
assert.ok(!L.isStale({ status: 'done', startedAt: 0 }, 99999));
console.log('ok popup');

// context is masked before it is cut, so a token on the edge cannot leak its tail
const jwt = 'eyJhbGciOiJI.eyJzdWIiOiIx.36POk6yJV_adQssw5c';
const around = L.contextAround(jwt + ' ' + 'x '.repeat(290), 'bank', ' ok');
assert.ok(!around.includes('adQssw5c'), around.slice(0, 60));
assert.strictEqual(L.contextAround('river  bank\n then the ', 'bank', ' of the river'), 'river bank then the bank of the river');
assert.ok(L.contextAround('a'.repeat(2000) + ' ', 'bank', ' ' + 'b '.repeat(2000)).length <= 1206);
console.log('ok context');

assert.strictEqual(L.errorText({ kind: 'other', message: 'Unterminated string in JSON' }), 'Không dịch được, thử lại.');
assert.strictEqual(L.errorText({ kind: 'busy' }), 'Google đang tạm giới hạn, thử lại sau ít phút.');
assert.strictEqual(L.errorText({ kind: 'network' }), 'Không kết nối được dịch vụ dịch. Kiểm tra mạng rồi thử lại.');
assert.strictEqual(L.errorText({ kind: 'timeout' }), 'Quá thời gian chờ, thử lại.');
for (const k of ['secret', 'long', 'empty']) assert.ok(!L.canRetry(k), k);
assert.ok(L.canRetry('other'));
console.log('ok errors');
