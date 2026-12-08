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
    cloud: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z',
    cloudOff: 'm2 2 20 20M5.78 5.78A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.31-.19M21.53 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7 7 0 0 0 10 5.07',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
    eyeOff: 'M10.7 5.1A10 10 0 0 1 22 12a13 13 0 0 1-1.7 2.7M6.6 6.6A13.5 13.5 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M2 2l20 20',
    swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
    settings: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4',
    bookmark: 'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
    dots: 'M5 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2ZM12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2ZM19 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2Z',
    language: 'm5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6',
    pencil: 'M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5zM15 5l4 4',
    external: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    cards: 'M4 8h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM6 8V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2',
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

  const voiceFor = lang => new Promise(resolve => {
    const pick = () => pickVoice(speechSynthesis.getVoices(), lang);
    if (speechSynthesis.getVoices().length) return resolve(pick());
    const done = () => { speechSynthesis.removeEventListener('voiceschanged', done); resolve(pick()); };
    speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, 1000);
  });

  let speaking = 0;
  const stopSpeaking = () => { speaking++; globalThis.speechSynthesis?.cancel(); };
  // lang: the text's language.
  async function speak(text, lang) {
    stopSpeaking();
    const mine = speaking;
    const voice = await voiceFor(lang || 'en'); // entries from before languages were stored are English
    if (!voice) return false;
    const { rate = 1 } = await chrome.storage.local.get('rate').catch(() => ({}));
    if (mine !== speaking) return true;
    for (const part of splitSentences(text)) {
      speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(part), { voice, lang: voice.lang, rate }));
    }
    return true;
  }

  const iconButton = (name, label, onclick, cls = 'ib') => el('button', { type: 'button', class: cls, 'aria-label': label, title: label, onclick }, icon(name));

  function speakButton(getText, label, lang) {
    const btn = iconButton('volume', label, async () => {
      if (!(await speak(getText(), lang))) { btn.disabled = true; btn.title = 'No voice for this language on this device'; }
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
      status.textContent = 'Copied';
      setTimeout(() => { status.textContent = ''; btn.replaceChildren(icon('copy'), status); }, 1500);
    });
    btn.append(status);
    return btn;
  }

  // Exactly two modes as tabs (the CSS is a fixed 2-column grid): arrows move and pick, only the selected tab is in the Tab order.
  // el.select(id) changes the selection without calling onPick.
  function modeSwitch(modes, selected, onPick) {
    const tabs = modes.map(m => el('button', { type: 'button', role: 'tab', onclick: () => pick(m.id) }, icon(m.icon), m.label));
    const wrap = el('div', { class: 'modes', role: 'tablist', onkeydown: e => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = (modes.findIndex(m => m.id === selected) + step + modes.length) % modes.length;
      pick(modes[i].id);
      tabs[i].focus();
    } }, ...tabs);
    function pick(id) {
      if (id === selected) return;
      wrap.select(id);
      onPick(id);
    }
    wrap.select = id => {
      selected = id;
      modes.forEach((m, i) => { tabs[i].setAttribute('aria-selected', m.id === id); tabs[i].tabIndex = m.id === id ? 0 : -1; });
    };
    wrap.select(selected);
    return wrap;
  }

  // An icon button that opens a small menu. items: [{ label, icon, danger?, onSelect }].
  function menuButton(label, items) {
    const close = (refocus = true) => {
      list.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (refocus) btn.focus();
    };
    const outside = e => { if (!e.composedPath().includes(wrap)) close(false); }; // composedPath: works inside shadow roots too
    const entries = items.map(it => el('button', { type: 'button', role: 'menuitem', tabindex: '-1', class: it.danger ? 'danger' : '',
      onclick: () => { close(false); it.onSelect(); } }, icon(it.icon), it.label));
    const list = el('div', { class: 'menu', role: 'menu', 'aria-label': label, hidden: '', onkeydown: e => {
      const i = entries.indexOf(e.target.closest('[role=menuitem]'));
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') close(false);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        entries[(i + (e.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length].focus();
      }
    } }, ...entries);
    const btn = iconButton('dots', label, () => {
      if (!list.hidden) return close();
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      entries[0].focus();
    });
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    const wrap = el('div', { class: 'more' }, btn, list);
    return wrap;
  }

  // Bookmark toggle. onToggle() returns whether the change worked; only then does the button flip.
  // Busy flag instead of `disabled`: disabling a focused button drops focus to <body>.
  function saveButton({ saved, label, onToggle }) {
    let busy = false;
    const set = on => {
      saved = on;
      btn.setAttribute('aria-pressed', on);
      btn.title = on ? 'Saved. Remove from review' : `Save “${label}” to learn`;
    };
    const btn = iconButton('bookmark', `Save “${label}” to learn`, async () => {
      if (busy) return;
      busy = true;
      btn.setAttribute('aria-disabled', 'true');
      try { if (await onToggle()) set(!saved); }
      finally { busy = false; btn.removeAttribute('aria-disabled'); }
    }, 'ib save');
    set(saved);
    return btn;
  }

  // Word diff parts ([text, 'same'|'del'|'add']) as struck and underlined words.
  function diffView(parts) {
    const out = el('span', { class: 'diff' });
    parts.forEach(([text, kind], i) => {
      if (i) out.append(' ');
      if (kind === 'same') return out.append(text);
      const del = kind === 'del';
      out.append(el(del ? 'del' : 'ins', {}, el('span', { class: 'sr' }, del ? 'removed: ' : 'added: '), text));
    });
    return out;
  }

  // One history entry (popup and its full-page tab), kept short: the result (in `to`) and the source (in `from`), one line each.
  // Clicking unfolds it in place; a rewrite then shows the full source and both versions, A1 and A2/B1.
  // pick: { checked, onCheck } shows a checkbox (select mode); onDelete and onSave fill the ⋯ menu; saved shows the Saved pill.
  function historyRow(item, { pick, onDelete, saved, onSave } = {}) {
    const rewrite = item.type === 'rewrite';
    const { from = '', to = '' } = item.result;
    const result = rewrite ? item.result.chat.text : item.result.translation;
    const tools = text => el('div', { class: 'acts' }, speakButton(() => text, 'Read aloud', to), copyButton(() => text, 'Copy'));
    const versions = rewrite ? [['chat', 'A1', item.result.chat], ...(item.result.polite ? [['polite', 'A2/B1', item.result.polite]] : [])] : [];
    const open = el('button', { type: 'button', class: 'open', 'aria-expanded': 'false', title: 'Show all',
      onclick: () => open.setAttribute('aria-expanded', row.classList.toggle('full')) },
      el('span', { class: 'en1', lang: to }, saved && el('span', { class: 'pill saved' }, icon('bookmark'), 'Saved'),
        rewrite && el('span', { class: 'pill chat' }, 'A1'), result),
      el('span', { class: 'sub vi1', lang: from }, item.source));
    const box = pick && el('input', { type: 'checkbox', class: 'pick', 'aria-label': 'Select: ' + result, onchange: e => pick.onCheck(e.target.checked) });
    if (box) box.checked = pick.checked;
    const top = tools(result);
    // Delete asks in the entry itself: its buttons turn into "Delete this entry?  [Delete] [Cancel]" until answered.
    const askDelete = () => {
      const kept = [...top.childNodes];
      const back = () => { row.classList.remove('asking'); top.onkeydown = null; top.replaceChildren(...kept); more.querySelector('button').focus(); };
      const cancel = el('button', { type: 'button', class: 'btn s', onclick: back }, 'Cancel');
      const yes = el('button', { type: 'button', class: 'btn s danger', onclick: async () => {
        yes.disabled = cancel.disabled = true;
        yes.textContent = 'Deleting…';
        if (!(await onDelete())) back(); // failed: the reason shows above the list, the entry stays
      } }, 'Delete');
      row.classList.add('asking');
      top.onkeydown = e => { if (e.key === 'Escape' && !cancel.disabled) back(); };
      top.replaceChildren(el('span', { class: 'ask', role: 'alert' }, 'Delete this entry?'), yes, cancel);
      cancel.focus();
    };
    const menu = [
      onSave && { label: saved ? 'Remove from review' : 'Save to learn', icon: 'bookmark', onSelect: onSave },
      onDelete && { label: 'Delete', icon: 'trash', danger: true, onSelect: askDelete },
    ].filter(Boolean);
    const more = menu.length && menuButton(`More actions: ${result.length > 60 ? result.slice(0, 59) + '…' : result}`, menu); // names the entry, kept short
    if (more) top.append(more);
    const row = el('div', { class: rewrite ? 'item rw' : 'item' },
      el('div', { class: 'top' }, box, open, top),
      rewrite && el('div', { class: 'detail' }, ...versions.map(([kind, level, v]) => el('div', { class: 'ver' },
        el('div', { class: 'grow' }, el('span', { class: 'en1', lang: to }, el('span', { class: 'pill ' + kind }, level), v.text),
          el('span', { class: 'sub vi1', lang: from }, v.meaning)),
        tools(v.text)))));
    return row;
  }

  // Google sync card, shared by the popup and the options page so both say the same thing.
  // onState(sheet, waiting) lets the popup colour its cloud button.
  function mountSync(panel, onState = () => {}) {
    let note = null;
    let confirming = false;
    const button = (label, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, label);
    async function draw() {
      const [{ sheet, sheetQueue = [], sheetError, saved = {} }, { writeTo }] = await Promise.all([chrome.storage.local.get(['sheet', 'sheetQueue', 'sheetError', 'saved']), getLangs()]);
      // Same count as the popup's Review button: live items on the studied side.
      const mine = Object.values(saved).filter(x => !x.deleted && sameLang(x.lang, writeTo));
      const due = mine.filter(x => x.card && isDue(x.card, Date.now())).length;
      const learn = mine.length ? el('div', { class: 'bar' }, el('button', { type: 'button', class: 'btn', onclick: () => chrome.tabs.create({ url: chrome.runtime.getURL('review.html') }) },
        `Saved to learn · ${mine.length} ${mine.length === 1 ? 'sentence' : 'sentences'}, ${due} due today`, icon('external'))) : '';
      const waiting = sheet ? sheetQueue.length : 0;
      const lastError = sheetError && syncErrorText(sheetError);
      const shown = note || (lastError && { tone: 'bad', text: lastError });
      onState(sheet, waiting);
      panel.classList.toggle('on', !!sheet);
      const about = el('p', { class: 'sub' }, 'Your history, settings and API key are kept in a Google Sheets file in your own Google Drive, not on our servers. Don\'t share it: it holds your API key.');
      const noteEl = shown?.text ? el('p', { class: shown.tone === 'bad' ? 'bad' : 'sub', role: shown.tone === 'bad' ? 'alert' : 'status' }, shown.text) : '';
      if (!sheet) return panel.replaceChildren(el('h2', {}, icon('cloudOff'), 'Not synced'), about,
        sheetQueue.length ? el('p', { class: 'sub' }, `${sheetQueue.length} entries will be saved when you sign in.`) : '', learn, noteEl,
        el('div', { class: 'bar' }, button('Sign in with Google', connect, 'btn m')));
      const cancel = button('Cancel', () => { confirming = false; draw(); });
      panel.replaceChildren(
        el('h2', {}, icon('cloud'), 'Synced with Google'),
        el('p', { class: 'sub' }, 'Account: ', el('span', { class: 'who' }, sheet.email)),
        about,
        learn,
        waiting ? el('p', { class: 'warn' }, `${waiting} entries not saved yet. Retrying every minute.`) : '',
        noteEl,
        ...(confirming
          ? [el('p', { class: 'warn', role: 'alert' }, 'Disconnect? History and saved sentences on this device will be cleared and new history won\'t be saved. The file stays in your Drive; connecting again picks it up.'),
            el('div', { class: 'bar' }, button('Disconnect', disconnect, 'btn danger'), cancel)]
          : [el('div', { class: 'bar' },
            el('a', { class: 'btn m', href: sheet.url, target: '_blank', rel: 'noreferrer' }, 'Open file'),
            waiting ? button('Sign in again', connect) : '',
            button('Disconnect', () => { confirming = true; note = null; draw(); }))]));
      if (confirming) cancel.focus();
    }
    // In the popup the Google window may close it; the service worker finishes and the next open redraws.
    async function connect() {
      note = { text: 'Opening Google sign-in…' }; // replaces any old error until this attempt ends
      draw();
      const r = await chrome.runtime.sendMessage({ type: 'connectSheet' });
      const text = r.ok ? null : syncErrorText(r.error.message);
      note = text ? { tone: 'bad', text } : { text: '' };
      draw();
    }
    async function disconnect() {
      await chrome.runtime.sendMessage({ type: 'disconnectSheet' });
      confirming = false;
      note = { text: 'Disconnected. The file is still in your Drive.' };
      draw();
    }
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.sheet || c.sheetQueue || c.sheetError || c.saved || LANG_KEYS.some(k => c[k]))) draw(); });
    draw();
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

  const api = { splitSentences, icon, el, speak, stopSpeaking, iconButton, speakButton, copyButton, modeSwitch, menuButton, saveButton, diffView, historyRow, mountSync, loadFonts };
  Object.assign(globalThis, api);
  if (typeof module !== 'undefined') module.exports = api;
})();
