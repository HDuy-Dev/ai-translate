const input = document.getElementById('key');
const status = document.getElementById('status');
loadFonts();
chrome.storage.local.get('apiKey').then(({ apiKey }) => { input.value = apiKey || ''; });
document.getElementById('save').onclick = async () => {
  await chrome.storage.local.set({ apiKey: input.value.trim() });
  status.textContent = 'Đã lưu ✓';
};
document.getElementById('check').onclick = async () => {
  const key = input.value.trim();
  if (!key) { status.textContent = errorText({ kind: 'nokey' }); return; }
  status.textContent = 'Đang kiểm tra…';
  const r = await chrome.runtime.sendMessage({ type: 'checkKey', key });
  status.textContent = r.ok ? 'Key dùng được ✓' : errorText(r.error);
};
