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
    info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 16v-4M12 8h.01',
    alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
    external: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    // review exercise kinds
    keyboard: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10',
    reorder: 'M5 4h6a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM15 14h4a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2ZM15 7h4v4M9 17H5v-4',
    gap: 'M3 12h4M17 12h4M9 9h6v6H9z',
    list: 'M6 5h.01M6 12h.01M6 19h.01M11 5h9M11 12h9M11 19h9',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4M9 9l4 4M13 9l-4 4',
    tone: 'M4 7h10M4 12h16M4 17h7M17 4l3 3-3 3',
    back: 'm15 6-6 6 6 6',
    sparkle: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 15v4M17 17h4',
    flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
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
    for (const part of splitSentences(text.replace(/`/g, ''))) { // backticks mark code for Slack, not for the voice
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
      onclick: e => { if (!it.keepOpen) close(false); it.onSelect(e); } }, icon(it.icon), it.label)); // keepOpen: toggles show their new state in place
    const list = el('div', { class: 'menu', role: 'menu', 'aria-label': label, tabindex: '-1', hidden: '', onkeydown: e => {
      const i = entries.indexOf(e.target.closest('[role=menuitem]'));
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') close(false);
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = entries.length, step = e.key === 'ArrowDown' ? 1 : -1;
        entries[i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n].focus();
      }
    } }, ...entries);
    const btn = iconButton('dots', label, e => {
      if (!list.hidden) return close();
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      (e.detail ? list : entries[0]).focus(); // a mouse click shows no focus ring on the first item; arrows still move from the list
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

  // A correction's details (result and history share it): You wrote with removed words struck, Why, phrases to remember.
  // wrote: false leaves out You wrote, for a place that already shows the changes inline.
  function fixDetails(source, r, props = {}, wrote = true) {
    const phrases = r.phrases || [];
    return el('dl', { ...props, class: 'why ' + (props.class || '') },
      wrote && el('dt', {}, 'You wrote'), wrote && el('dd', { lang: r.to }, diffView(wordDiff(source, r[fixedSlot(r)].text).filter(([, k]) => k !== 'add'))),
      r.why && el('dt', {}, 'Why'), r.why && el('dd', { lang: r.from }, r.why),
      phrases.length > 0 && el('dt', {}, 'Remember'),
      phrases.length > 0 && el('dd', { class: 'chips' }, ...phrases.map(p => el('span', { class: 'chip' }, el('span', { lang: r.to }, p.text),
        p.meaning && el('span', { class: 'sub', lang: r.from }, ' — ' + p.meaning)))));
  }
  // A rewrite's sentence with its `backticked` names shown as code (the text itself keeps the backticks for Copy).
  const codeText = text => el('span', {}, ...String(text).split('`').map((part, i) => (i % 2 ? el('code', {}, part) : part)));
  // The changed words of a corrected sentence, highlighted.
  const fixedText = (source, text) => diffView(wordDiff(source, text).filter(([, k]) => k !== 'del'));
  // Said when a correction's other version only repeated it: the corrected sentence fits that style too.
  const toneNote = r => (fixedSlot(r) === 'polite' ? 'Fine for chat too' : 'Already polite');

  // One history entry (popup and its full-page tab), kept short: the result (in `to`) and the source (in `from`), one line each.
  // Clicking unfolds it in place; a rewrite then shows the full source and both versions, A1 and A2/B1;
  // a correction keeps its inline changes as the heading and adds IPA and its details.
  // pick: { checked, onCheck } shows a checkbox (select mode); onSave adds the bookmark toggle (saved: its state); onDelete adds the delete button.
  function historyRow(item, { pick, onDelete, saved, onSave } = {}) {
    const rewrite = item.type === 'rewrite';
    const { from = '', to = '' } = item.result;
    const fix = rewrite && fixedSlot(item.result), main = rewrite && item.result[fix || 'chat']; // a correction leads with its corrected version
    const result = rewrite ? main.text : item.result.translation;
    const tools = text => el('div', { class: 'acts' }, speakButton(() => text, 'Read aloud', to), copyButton(() => text, 'Copy'));
    const fixed = !!fix;
    const shown = rewrite ? shownSlots(item.result) : [];
    const versions = [['chat', 'A1'], ['polite', 'A2/B1']].filter(([k]) => shown.includes(k)).map(([k, level]) => [k, level, item.result[k]]);
    const open = el('button', { type: 'button', class: 'open', 'aria-expanded': 'false', title: 'Show all',
      onclick: () => open.setAttribute('aria-expanded', row.classList.toggle('full')) },
      el('span', { class: 'en1', lang: to }, fixed ? diffView(wordDiff(item.source, result)) : codeText(result)),
      // a correction puts what was wrong and its fix on one line, so the second line is its meaning, not the source again
      el('span', { class: 'sub vi1', lang: from }, fixed ? main.meaning : item.source));
    const box = pick && el('input', { type: 'checkbox', class: 'pick', 'aria-label': 'Select: ' + result, onchange: e => pick.onCheck(e.target.checked) });
    if (box) box.checked = pick.checked;
    const top = tools(result);
    if (onSave) top.append(saveButton({ saved, label: result, onToggle: onSave }));
    // Delete asks in the entry itself: its buttons turn into "Delete this entry?  [Delete] [Cancel]" until answered.
    const askDelete = () => {
      const kept = [...top.childNodes];
      const back = () => { row.classList.remove('asking'); top.onkeydown = null; top.replaceChildren(...kept); del.focus(); };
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
    const del = onDelete && iconButton('trash', `Delete: ${result.length > 60 ? result.slice(0, 59) + '…' : result}`, askDelete, 'ib del'); // names the entry, kept short
    if (del) top.append(del);
    const row = el('div', { class: rewrite ? 'item rw' + (fixed ? ' fix' : '') : 'item' },
      el('div', { class: 'top' }, box, open, top),
      rewrite && el('div', { class: 'detail' }, ...versions.map(([kind, level, v]) => el('div', { class: 'ver' },
        el('div', { class: 'grow' }, el('span', { class: 'tags' }, el('span', { class: 'pill ' + kind }, level)),
          el('span', { class: 'en1', lang: to }, kind === fix ? fixedText(item.source, v.text) : codeText(v.text)),
          v.ipa && el('span', { class: 'ipa' }, v.ipa),
          el('span', { class: 'sub vi1', lang: from }, codeText(v.meaning)),
          kind === fix && shown.length < 2 && el('span', { class: 'polite-ok' }, icon('check'), toneNote(item.result))),
        tools(v.text))),
        fixed && fixDetails(item.source, item.result, {}, false)));
    return row;
  }

  // Google sync card, shared by the popup and the options page so both say the same thing.
  // onState(sheet, waiting) lets the popup colour its cloud button.
  function mountSync(panel, onState = () => {}) {
    let note = null;
    let confirming = false;
    const button = (label, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, label);
    async function draw() {
      const { sheet, sheetQueue = [], sheetError } = await chrome.storage.local.get(['sheet', 'sheetQueue', 'sheetError']);
      const waiting = sheet ? sheetQueue.length : 0;
      const lastError = sheetError && syncErrorText(sheetError);
      const shown = note || (lastError && { tone: 'bad', text: lastError });
      onState(sheet, waiting);
      panel.classList.toggle('on', !!sheet);
      const about = el('p', { class: 'sub' }, 'Your history, settings and API key are kept in a Google Sheets file in your own Google Drive, not on our servers. Don\'t share it: it holds your API key.');
      const noteEl = shown?.text ? el('p', { class: shown.tone === 'bad' ? 'bad' : 'sub', role: shown.tone === 'bad' ? 'alert' : 'status' }, shown.text) : '';
      if (!sheet) return panel.replaceChildren(el('h2', {}, icon('cloudOff'), 'Not synced'), about,
        sheetQueue.length ? el('p', { class: 'sub' }, `${sheetQueue.length} entries will be saved when you sign in.`) : '', noteEl,
        el('div', { class: 'bar' }, button('Sign in with Google', connect, 'btn m')));
      const cancel = button('Cancel', () => { confirming = false; draw(); });
      panel.replaceChildren(
        el('h2', {}, icon('cloud'), 'Synced with Google'),
        el('p', { class: 'sub' }, 'Account: ', el('span', { class: 'who' }, sheet.email)),
        about,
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
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.sheet || c.sheetQueue || c.sheetError)) draw(); });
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
      // review page headings; variable font, one file covers 700–800
      ['HT Round', 'baloo-latin-700', '700 800', latin], ['HT Round', 'baloo-vietnamese-700', '700 800', viet],
      ['HT IPA', 'charis-latin-400', '400', latin], ['HT IPA', 'charis-latin-ext-400', '400', ext],
    ];
    for (const [family, file, weight, unicodeRange] of faces) {
      const face = new FontFace(family, `url("${chrome.runtime.getURL(`fonts/${file}.woff2`)}")`, { weight, unicodeRange });
      document.fonts.add(face);
      face.load().catch(() => {}); // page CSP may block it; system font is the fallback
    }
  }

  const api = { splitSentences, icon, el, speak, stopSpeaking, iconButton, speakButton, copyButton, modeSwitch, menuButton, saveButton, diffView, fixDetails, fixedText, codeText, toneNote, historyRow, mountSync, loadFonts };
  Object.assign(globalThis, api);
  if (typeof module !== 'undefined') module.exports = api;
})();
