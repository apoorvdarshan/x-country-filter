const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");

test("only enabled filters download; refresh replaces removed handles and survives failures", async () => {
  const settings = { enabled: true, hideListedReplies: false };
  const state = {};
  let syncListener;
  let alarmListener;
  let requests = 0;
  let text = "Example\r\nOther\n";
  const unused = { addListener() {} };
  const chrome = {
    runtime: { onInstalled: unused, onStartup: unused },
    alarms: { get: async () => ({}), onAlarm: { addListener(fn) { alarmListener = fn; } } },
    storage: {
      sync: { get: async () => settings },
      local: { set: async patch => Object.assign(state, patch) },
      onChanged: { addListener(fn) { syncListener = fn; } }
    }
  };
  vm.runInNewContext(fs.readFileSync("reply-list.js", "utf8"), {
    chrome, AbortSignal,
    fetch: async (url, options) => {
      assert.equal(url, "https://blockedforaireply.com/api/usernames.txt");
      assert.equal(options.credentials, "omit");
      requests++;
      return { ok: true, text: async () => text };
    }
  });
  const tick = () => alarmListener({ name: "refreshReplyList" });
  await tick();
  assert.equal(requests, 0);
  settings.hideListedReplies = true;
  await syncListener({ hideListedReplies: {} }, "sync");
  assert.deepEqual([...state.replyList], ["example", "other"]);
  text = "Other";
  await tick();
  assert.deepEqual([...state.replyList], ["other"]);
  text = "<html>Unavailable</html>";
  await tick();
  assert.equal(state.replyListFailed, true);
  assert.deepEqual([...state.replyList], ["other"]);
});

test("report menu opens a tagged X reply to the selected post", () => {
  const opened = [];
  const menus = [];
  const article = { querySelectorAll: () => timestamps };
  const more = { closest: () => article, click() {} };
  function timestamp(pathname, owner) {
    const link = { pathname, closest: () => owner };
    return { closest: () => link };
  }
  const timestamps = [
    timestamp("/example/status/100", {}), // Nested article by the same author.
    timestamp("/other/status/200", article),
    timestamp("/example/status/invalid", article)
  ];
  let onClick;
  let onMutation;
  let button;
  let onReport;
  const document = {
    addEventListener(type, handler) { onClick = handler; },
    querySelectorAll: () => menus,
    createElement: () => ({
      setAttribute() {}, prepend() {},
      addEventListener(type, handler) { onReport = handler; }
    })
  };
  vm.runInNewContext(fs.readFileSync("report-menu.js", "utf8"), {
    document, URL, clearTimeout() {}, setTimeout() {},
    MutationObserver: class {
      constructor(fn) { onMutation = fn; }
      observe() {}
      disconnect() {}
    },
    chrome: { runtime: { getURL: path => path } },
    XCF_DETECTION: { getAuthorHandle: () => "example" },
    window: { open: (...args) => opened.push(args) }
  });
  const clickMore = () => onClick({ target: { closest: () => more } });
  clickMore();
  assert.equal(onMutation, undefined, "skip articles without their own valid permalink");

  const id = "2125923307002470407";
  timestamps.push(timestamp(`/Example/status/${id}/`, article));
  clickMore();
  menus.push({ querySelector: () => true, append(item) { button = item; } });
  onMutation();
  assert.equal(button.textContent, "Report with @blocked4aireply");
  assert.equal(opened.length, 0);
  onReport({ stopPropagation() {} });
  assert.deepEqual(opened, [[
    `https://x.com/intent/tweet?in_reply_to=${id}&text=%40blocked4aireply`,
    "_blank", "noopener,noreferrer"
  ]]);
});
