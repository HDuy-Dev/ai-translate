// Speech, icons, buttons and fonts shared by the selection bubble and the popup.
(() => {
  const splitSentences = text => (text.match(/.+?(?:[.!?]+(?=\s|$)|$)/gs) || []).map(s => s.trim()).filter(Boolean);

  const PATHS = {
    volume: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    check: 'M20 6 9 17l-5-5',
    x: 'M18 6 6 18M6 6l12 12',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
    chevron: 'm9 6 6 6-6 6',
    settings: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', PATHS[name]);
    svg.append(path);
    return svg;
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node[k] = v;
      else node.setAttribute(k, v);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false && c !== ''));
    return node;
  }

  const englishVoice = () => new Promise(resolve => {
    const pick = () => {
      const en = speechSynthesis.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang));
      return en.find(v => v.localService && /en[-_]US/i.test(v.lang)) || en.find(v => v.localService) || en[0];
    };
    if (speechSynthesis.getVoices().length) return resolve(pick());
    const done = () => { speechSynthesis.removeEventListener('voiceschanged', done); resolve(pick()); };
    speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, 1000);
  });

  let speaking = 0;
  const stopSpeaking = () => { speaking++; globalThis.speechSynthesis?.cancel(); };
  async function speak(text) {
    stopSpeaking();
    const mine = speaking;
    const voice = await englishVoice();
    if (!voice) return false;
    const { rate = 1 } = await chrome.storage.local.get('rate').catch(() => ({}));
    if (mine !== speaking) return true;
    for (const part of splitSentences(text)) {
      speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(part), { voice, lang: voice.lang, rate }));
    }
    return true;
  }

  const iconButton = (name, label, onclick, cls = 'ib') => el('button', { type: 'button', class: cls, 'aria-label': label, title: label, onclick }, icon(name));

  function speakButton(getText, label) {
    const btn = iconButton('volume', label, async () => {
      if (!(await speak(getText()))) { btn.disabled = true; btn.title = 'Máy chưa có giọng đọc tiếng Anh'; }
    }, 'ib p');
    return btn;
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch { // http pages have no async clipboard
      const area = el('textarea');
      area.value = text;
      document.documentElement.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    }
  }

  function copyButton(getText, label) {
    const status = el('span', { class: 'sr', role: 'status' });
    const btn = iconButton('copy', label, async () => {
      if (!(await copyText(getText()))) return;
      btn.replaceChildren(icon('check'), status);
      status.textContent = 'Đã sao chép';
      setTimeout(() => { status.textContent = ''; btn.replaceChildren(icon('copy'), status); }, 1500);
    });
    btn.append(status);
    return btn;
  }

  let fontsLoaded = false;
  // @font-face is ignored inside shadow roots, so register on the document.
  function loadFonts() {
    if (fontsLoaded) return;
    fontsLoaded = true;
    const latin = 'U+0000-00FF,U+2000-206F';
    const viet = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB';
    const ext = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0300-036F,U+1D00-1DBF';
    const faces = [
      ...['400', '500'].flatMap(w => [['HT Sans', `jakarta-latin-${w}`, w, latin], ['HT Sans', `jakarta-vietnamese-${w}`, w, viet]]),
      ['HT IPA', 'charis-latin-400', '400', latin], ['HT IPA', 'charis-latin-ext-400', '400', ext],
    ];
    for (const [family, file, weight, unicodeRange] of faces) {
      const face = new FontFace(family, `url("${chrome.runtime.getURL(`fonts/${file}.woff2`)}")`, { weight, unicodeRange });
      document.fonts.add(face);
      face.load().catch(() => {}); // page CSP may block it; system font is the fallback
    }
  }

  const api = { splitSentences, icon, el, speak, stopSpeaking, iconButton, speakButton, copyButton, loadFonts };
  Object.assign(globalThis, api);
  if (typeof module !== 'undefined') module.exports = api;
})();
