// MV3 service worker. Download the public list once per browser, not per tab.
const alarmName = "refreshReplyList";
let refreshing;

async function downloadList() {
  const { enabled, hideListedReplies } = await chrome.storage.sync.get({
    enabled: true, hideListedReplies: false
  });
  if (!enabled || !hideListedReplies) return;
  try {
    const response = await fetch("https://blockedforaireply.com/api/usernames.txt", {
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-cache",
      redirect: "error", signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error("List unavailable");
    const handles = (await response.text()).trim().split(/\r?\n/);
    if (!handles.every(handle => /^[a-z0-9_]{1,15}$/i.test(handle))) {
      throw new Error("Invalid username list");
    }
    await chrome.storage.local.set({
      replyList: [...new Set(handles.map(handle => handle.toLowerCase()))],
      replyListUpdated: Date.now(), replyListFailed: false
    });
  } catch {
    await chrome.storage.local.set({ replyListFailed: true });
  }
}

function refresh() {
  if (!refreshing) refreshing = downloadList().finally(() => { refreshing = null; });
  return refreshing;
}

async function schedule() {
  if (!await chrome.alarms.get(alarmName)) {
    await chrome.alarms.create(alarmName, { periodInMinutes: 60 });
  }
  await refresh();
}

chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === alarmName) return refresh();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && (changes.hideListedReplies || changes.enabled)) return schedule();
});
