const DEFAULTS = { enabled: true, sensitivity: 5, duration: 3.5, direction: 'right' };
chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(null);
  await chrome.storage.local.set({ ...DEFAULTS, ...cur });
});
chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'snap-now') return;
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { type: 'snap' }).catch(() => {});
});
