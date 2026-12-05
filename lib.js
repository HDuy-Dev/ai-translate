// Pure helpers shared by the service worker, content script, popup and test.js.
(() => {
  const SECRET = [
    /\bhttps?:\/\/\S+|\bwww\.\S+/gi,
    /[^\s@]+@[^\s@]+\.[^\s@]+/g,
    /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
    /\b(?:sk-|ghp_|AIza)[\w-]+/g,
    /(?<!\S)(?=\S*\d)(?=\S*[A-Za-z])\S{20,}/g, // long mixed letter+digit run
  ];
  const hasSecret = text => SECRET.some(re => text.search(re) !== -1);
  const maskSecrets = text => SECRET.reduce((t, re) => t.replace(re, '[ẩn]'), text);

  // Mask before cutting, so a token on the window edge cannot leak its tail.
  function contextAround(before, selected, after) {
    const clean = s => maskSecrets(s).replace(/\s+/g, ' ');
    return (clean(before.slice(-5000)).slice(-600) + clean(selected) + clean(after.slice(0, 5000)).slice(0, 600)).trim();
  }

  function checkText(text, max) {
    if (!text.trim()) return 'empty';
    if (text.length > max) return 'long';
    return hasSecret(text) ? 'secret' : null;
  }

  function addHistory(list, item) {
    const rest = list.filter(x => !(x.type === item.type && x.source === item.source));
    let same = 0;
    return [item, ...rest].filter(x => x.type !== item.type || ++same <= 30);
  }

  function placeBox(rect, box, view) {
    const left = Math.max(8, Math.min(rect.left, view.w - box.w - 8));
    let top = rect.bottom + 6;
    if (top + box.h > view.h - 8) top = rect.top - box.h - 6;
    return { left, top: Math.max(8, Math.min(top, view.h - box.h - 8)) };
  }

  function errorKind(status, message = '') {
    if (message === 'NO_KEY') return 'nokey';
    if (status === 429) return 'quota';
    if (status === 403 || (status === 400 && /api.?key/i.test(message))) return 'badkey';
    return 'other';
  }

  function errorText({ kind, message = '' }) {
    const wait = /retry in ([\d.]+)s/i.exec(message);
    return {
      secret: 'Không gửi: đoạn này giống mật khẩu, key hoặc địa chỉ riêng.',
      long: 'Đoạn quá dài.',
      empty: 'Chưa có nội dung.',
      nokey: 'Nhập key Gemini để dùng tính năng này.',
      badkey: 'Key không hợp lệ.',
      busy: 'Google đang tạm giới hạn, thử lại sau ít phút.',
      network: 'Không kết nối được dịch vụ dịch. Kiểm tra mạng rồi thử lại.',
      timeout: 'Quá thời gian chờ, thử lại.',
      quota: wait ? `Hết lượt miễn phí, thử lại sau ${Math.ceil(wait[1])} giây.` : 'Hết lượt miễn phí, thử lại sau.',
    }[kind] || 'Không dịch được, thử lại.';
  }

  // Retrying the same input cannot fix these.
  const canRetry = kind => !['secret', 'long', 'empty'].includes(kind);

  // The service worker can be killed mid-request, leaving 'loading' behind forever.
  const isStale = (state, now) => state.status === 'loading' && now - state.startedAt > 30000;

  const api = { hasSecret, maskSecrets, checkText, addHistory, placeBox, errorKind, errorText, canRetry, isStale, contextAround };
  Object.assign(globalThis, api);
  if (typeof module !== 'undefined') module.exports = api;
})();
