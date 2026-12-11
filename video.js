// Hover a word in a video's subtitles to see what it means. Opens content.js's popup.
(() => {
  const SKIP = 'button,a,input,select,textarea,[role=button],[role=slider],[role=menu],[role=menuitem]';
  const HOVER_MS = 300, CLOSE_MS = 100, RESUME_MS = 400, PAD = 6;
  let enabled = true;
  let watched = null, watchedSrc = '', playerRoot = null, lines = [];
  let hoverTimer, closeTimer, resumeTimer, readTimer;
  let pointer = { x: 0, y: 0 };
  let paused = null;   // the video this hover paused
  let wordRect = null; // of the word the popup is about
  let hoverRect = null; // where it was when hovered: the pointer may still be there after the caption moved
  let anchor = null, frame = 0; // the hovered word in the page's text, followed while the popup is open
  let native = null;   // { video, track, box, draw }: native captions redrawn as text

  // The hovered word's highlight, drawn over it so the page's own caption markup is never touched.
  const mark = document.createElement('div');
  function highlight(rect) {
    const o = origin();
    mark.style.cssText = `all:initial;position:absolute;pointer-events:none;z-index:2147483646;border-radius:3px;background:#ffd40059;box-shadow:0 0 0 2px #ffd400;`
      + `left:${rect.left + o.x}px;top:${rect.top + o.y}px;width:${rect.width}px;height:${rect.height}px`;
    (document.fullscreenElement || document.documentElement).append(mark);
  }

  const inside = (r, x, y, pad = 0) => x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  const videoAt = (x, y) => [...document.querySelectorAll('video')].find(v => inside(v.getBoundingClientRect(), x, y) && !(v.muted && v.loop) && v.checkVisibility());

  // The highest ancestor not much bigger than the video: captions live somewhere under it. Players are often larger
  // than the picture (letterbox, vertical clips); textsIn() still only reads inside the video.
  function rootOf(video) {
    const v = video.getBoundingClientRect();
    let root = video.parentElement;
    for (let e = root; e && e !== document.body; e = e.parentElement) {
      const r = e.getBoundingClientRect();
      if (r.width * r.height <= v.width * v.height * 4) root = e;
    }
    return root;
  }

  // Visible text nodes whose centre lies in `area`. Measured, not hit-tested: overlays and pointer-events don't matter.
  function textsIn(area) {
    const out = [];
    const walker = document.createTreeWalker(playerRoot, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!/\p{L}/u.test(node.data) || parent.closest(SKIP) || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 8) continue; // screen-reader copies
      if (inside(area, (rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2)) out.push({ node, rect });
    }
    return out;
  }

  const joined = items => items.map(i => i.node.data).join(' ').replace(/\s+/g, ' ').trim();

  function readCaptions() {
    const v = watched.getBoundingClientRect();
    const line = joined(textsIn({ left: v.left, right: v.right, top: v.top + v.height / 2, bottom: v.bottom }));
    if (line) lines = addLine(lines, line);
  }

  const observer = new MutationObserver(() => {
    readTimer ||= setTimeout(() => { readTimer = 0; if (watched?.isConnected) readCaptions(); }, 250);
  });

  function watch(video) {
    const same = video === watched && video.currentSrc === watchedSrc;
    const found = rootOf(video);
    if (same && found === playerRoot) return; // theater mode and the like resize the player
    observer.disconnect();
    watched = video;
    watchedSrc = video.currentSrc;
    playerRoot = found;
    if (!same) lines = [];
    observer.observe(playerRoot, { subtree: true, childList: true, characterData: true });
    readCaptions();
  }

  // shortcut: while hovering, the native caption menu shows "off"; draw our own toggle if users ask.
  function takeNative(video) {
    const track = [...video.textTracks].find(t => t.mode === 'showing' && (t.kind === 'subtitles' || t.kind === 'captions'));
    if (document.fullscreenElement === video) return releaseNative(); // nothing can be drawn over a fullscreen <video>
    if (!track) return;
    releaseNative(native?.track !== track);
    const box = document.createElement('div');
    box.style.cssText = 'all:initial;position:absolute;pointer-events:none;text-align:center;transform:translateY(-100%);z-index:2147483646';
    const text = document.createElement('span');
    text.style.cssText = 'white-space:pre-line;background:#000c;color:#fff;font:18px/1.5 system-ui;padding:2px 6px';
    box.append(text);
    const draw = () => {
      text.textContent = [...track.activeCues || []].map(c => c.getCueAsHTML?.().textContent || '').join('\n');
      box.style.left = video.offsetLeft + 'px';
      box.style.top = video.offsetTop + video.offsetHeight * .88 + 'px';
      box.style.width = video.offsetWidth + 'px';
    };
    track.mode = 'hidden';
    track.addEventListener('cuechange', draw);
    video.after(box);
    draw();
    native = { video, track, box, draw };
  }

  function releaseNative(restore = true) {
    if (!native) return;
    const { track, box, draw } = native;
    track.removeEventListener('cuechange', draw);
    box.remove();
    if (restore && track.mode === 'hidden') track.mode = 'showing';
    native = null;
  }

  // Players move captions when their control bar shows or hides, and may redraw them: stay on the word.
  function follow() {
    frame = requestAnimationFrame(follow);
    let { node } = anchor;
    if (!node.isConnected || node.data !== anchor.data) {
      node = textsIn(watched.getBoundingClientRect()).find(t => t.node.data === anchor.data)?.node;
      if (!node) return mark.remove();
      anchor.node = node;
    }
    const range = document.createRange();
    range.setStart(node, anchor.start);
    range.setEnd(node, anchor.end);
    const rect = range.getBoundingClientRect();
    if (mark.isConnected && Math.abs(rect.left - wordRect.left) < 1 && Math.abs(rect.top - wordRect.top) < 1) return;
    wordRect = rect;
    highlight(rect);
    if (host.matches(':hover')) return; // never pull the popup from under the pointer
    const o = origin();
    selected.rect = { left: rect.left + o.x, top: rect.top + o.y, bottom: rect.bottom + o.y };
    place();
  }

  const onWord = (x, y) => wordRect && (inside(wordRect, x, y, PAD) || inside(hoverRect, x, y, PAD));

  function wordUnder(x, y) {
    const v = watched.getBoundingClientRect();
    const items = textsIn(v);
    const range = document.createRange();
    for (const { node, rect } of items) {
      if (!inside(rect, x, y)) continue;
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        if (![...range.getClientRects()].some(r => inside(r, x, y))) continue;
        const hit = wordAt(node.data, i);
        if (!hit) return null;
        range.setStart(node, hit.start);
        range.setEnd(node, hit.end);
        // The caption block: text stacked with this line, less than a line apart.
        const block = new Set([items.find(t => t.node === node)]);
        let { top, bottom } = rect;
        for (let grew = true; grew;) {
          grew = false;
          for (const t of items) {
            if (block.has(t) || t.rect.top - bottom > rect.height || top - t.rect.bottom > rect.height) continue;
            block.add(t);
            top = Math.min(top, t.rect.top);
            bottom = Math.max(bottom, t.rect.bottom);
            grew = true;
          }
        }
        return { word: hit.word, anchor: { node, data: node.data, start: hit.start, end: hit.end }, rect: range.getBoundingClientRect(), visible: joined(items.filter(t => block.has(t))) };
      }
    }
    return null;
  }

  // A click may or may not toggle playback (the picture does, a volume button does not): resume only if nothing did.
  function resumeAfterClick(video) {
    let toggled = false;
    const note = () => { toggled = true; };
    video.addEventListener('play', note, { once: true });
    video.addEventListener('pause', note, { once: true });
    window.addEventListener('mouseup', () => setTimeout(() => {
      video.removeEventListener('play', note);
      video.removeEventListener('pause', note);
      if (!toggled && video.paused) video.play().catch(() => {});
    }, 100), { capture: true, once: true });
  }

  function closed(reason) {
    clearTimeout(closeTimer);
    closeTimer = 0;
    cancelAnimationFrame(frame);
    wordRect = null;
    mark.remove();
    if (reason === 'code') return resumeLater();
    if (paused && reason === 'click') resumeAfterClick(paused);
    else paused?.play().catch(() => {});
    paused = null;
  }

  // The popup goes at once; playback waits, so moving to the next word does not blink the video on and off.
  function resumeLater() {
    clearTimeout(resumeTimer);
    resumeTimer = paused && setTimeout(() => {
      resumeTimer = 0;
      paused?.play().catch(() => {});
      paused = null;
    }, RESUME_MS);
  }

  function lookUp(x, y) {
    if (!watched?.isConnected || (selected && !selected.onClose)) return;
    const hit = wordUnder(x, y);
    if (!hit || (selected && onWord(x, y))) return;
    keepOpen(); // a close armed on the way here belongs to the previous word
    clearTimeout(resumeTimer);
    resumeTimer = 0;
    readCaptions();
    wordRect = hoverRect = hit.rect;
    anchor = hit.anchor;
    if (!watched.paused) { watched.pause(); paused = watched; }
    openPopup({ text: hit.word, context: lines.join(' ') || hit.visible, sentence: sentenceFrom(lines, hit.visible),
      title: document.title, rect: hit.rect, mode: 'context', onClose: closed });
    highlight(hit.rect);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(follow);
  }

  // The short delay only forgives a wobble on the way into the popup; further moves do not postpone it.
  function armClose() {
    if (!selected?.onClose || closeTimer) return;
    closeTimer = setTimeout(() => {
      closeTimer = 0;
      if (root.activeElement?.matches('select,input')) return; // picking a language or typing a key
      hide();
      if (!videoAt(pointer.x, pointer.y)) releaseNative();
    }, CLOSE_MS);
  }

  function keepOpen() {
    clearTimeout(closeTimer);
    closeTimer = 0;
  }

  window.addEventListener('mousemove', e => {
    clearTimeout(hoverTimer);
    // !chrome.runtime.id: the extension was reloaded and this copy can no longer translate.
    if (!enabled || !chrome.runtime?.id || e.buttons || (selected && !selected.onClose)) return;
    if (e.target === host) return keepOpen();
    const { clientX: x, clientY: y } = e;
    pointer = { x, y };
    if (selected && onWord(x, y)) return keepOpen();
    armClose();
    if (resumeTimer) resumeLater(); // still on the move: maybe heading for the next word
    const video = videoAt(x, y);
    if (!video) { if (!selected) releaseNative(); return; }
    watch(video);
    takeNative(video);
    hoverTimer = setTimeout(lookUp, HOVER_MS, x, y);
  }, { capture: true, passive: true });

  document.addEventListener('fullscreenchange', () => releaseNative()); // the next move takes the track again
  document.documentElement.addEventListener('mouseleave', () => {
    clearTimeout(hoverTimer);
    if (selected?.onClose) armClose();
    else releaseNative();
  });

  function setEnabled(value) {
    enabled = value !== false;
    if (enabled) return;
    clearTimeout(hoverTimer);
    if (selected?.onClose) hide();
    releaseNative();
    observer.disconnect();
    watched = null;
  }
  chrome.storage.local.get('videoHover').then(o => setEnabled(o.videoHover)).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.videoHover) setEnabled(c.videoHover.newValue); });
})();
