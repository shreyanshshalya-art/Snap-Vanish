const $ = (id) => document.getElementById(id);
const DEFAULTS = { enabled: true, sensitivity: 5, duration: 3.5, direction: 'right' };
let cfg = { ...DEFAULTS };
const save = (k, v) => { cfg[k] = v; chrome.storage.local.set({ [k]: v }); paint(); };
function paint() {
  $('enabled').checked = cfg.enabled; $('sensitivity').value = cfg.sensitivity; $('duration').value = cfg.duration; $('direction').value = cfg.direction;
  $('sensO').textContent = cfg.sensitivity + ' / 10'; $('durO').textContent = Number(cfg.duration).toFixed(1) + ' s';
}
async function ask(type) {
  try { const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return await chrome.tabs.sendMessage(t.id, { type }); } catch (_) { return undefined; }
}
async function refresh() {
  const s = await ask('status'), el = $('status');
  $('snap').disabled = $('capture').disabled = !s;
  if (!cfg.enabled) { el.className = 'status warn'; el.textContent = 'Snap Vanish is switched off.'; return; }
  if (!s) { el.className = 'status'; el.textContent = 'No active camera on this tab. Open a Meet, Teams or Zoom call (web) and turn your camera on.'; return; }
  if (s.error) { el.className = 'status warn'; el.textContent = 'AI models failed to load. Your camera passes through unchanged.'; return; }
  if (!s.models) { el.className = 'status'; el.textContent = 'Loading the AI models…'; return; }
  el.className = 'status ok';
  el.textContent = s.capturing ? 'Capturing the empty room… step out of view.' : s.vanished ? 'You are vanished. Snap again to come back.'
    : `Ready. Room learned: ${s.learning}%. ${s.audio ? 'Mic click confirmation on.' : 'Mic confirmation unavailable (hand-only mode).'}`;
}
(async () => {
  cfg = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) }; paint();
  $('enabled').onchange = (e) => save('enabled', e.target.checked);
  $('sensitivity').oninput = (e) => save('sensitivity', +e.target.value);
  $('duration').oninput = (e) => save('duration', +e.target.value);
  $('direction').onchange = (e) => save('direction', e.target.value);
  $('snap').onclick = async () => { await ask('snap'); refresh(); };
  $('capture').onclick = async () => { await ask('capture'); window.close(); };
  $('shortcuts').onclick = (e) => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); };
  chrome.commands.getAll((cmds) => { const c = cmds.find((x) => x.name === 'snap-now'); $('key').textContent = (c && c.shortcut) || 'not set'; });
  refresh(); setInterval(refresh, 1000);
})();
