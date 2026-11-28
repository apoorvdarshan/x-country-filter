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

test("report form prefills only a validated X permalink and never submits", () => {
  const script = fs.readFileSync("report-form.js", "utf8");
  const url = "https://x.com/example/status/12345";
  const input = { dispatchEvent() {} };
  let opened = 0;
  const document = { querySelector(selector) {
    if (selector === "button[data-report]") return { click() { opened++; } };
    assert.equal(selector, "#report-url");
    return input;
  } };
  for (const target of ["https://example.com/", url]) {
    vm.runInNewContext(script, {
      URLSearchParams, Event, document,
      location: { hash: "#report-reply=" + encodeURIComponent(target) }
    });
  }
  assert.equal(opened, 1);
  assert.equal(input.value, url);
});
