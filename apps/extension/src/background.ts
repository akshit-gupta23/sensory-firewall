// Seeds default settings on install. All other logic lives in the content script.
chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.sync.get({ profile: "photosensitive-strict", enabled: true, calm: false });
  await chrome.storage.sync.set(cur);
});
