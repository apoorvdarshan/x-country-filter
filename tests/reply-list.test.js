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

function reportFixture({ draft = "", inline = false } = {}) {
  const menus = [];
  const editors = [];
  const listeners = {};
  const edits = [];
  const article = { querySelectorAll: selector => selector === "a[href] time" ? timestamps : replies };
  const more = { closest: () => article, click() {} };
  function timestamp(pathname, owner) {
    const link = { pathname, closest: () => owner };
    return { closest: () => link };
  }
  const timestamps = [
    timestamp("/example/status/100", {}),
    timestamp("/other/status/200", article),
    timestamp("/example/status/invalid", article)
  ];
  const id = "2125923307002470407";
  const editor = {
    textContent: draft,
    closest(selector) { return selector.includes("contenteditable") || !inline ? this : null; },
    focus() { document.activeElement = editor; }
  };
  const unrelated = { closest: () => null };
  editors.push(unrelated);
  if (inline) editors.push(editor);
  const replies = [
    { closest: () => ({}), click: () => assert.fail("nested reply selected") },
    { closest: () => article, isConnected: true, click() {
      state.replyClicks++;
      if (inline) editor.focus();
    } }
  ];
  let onMutation;
  let onReport;
  const state = {
    replyClicks: 0, edits, timestamps,
    mountEditor() { editors.push(editor); onMutation(); },
    chooseReport() { onReport({ stopPropagation() {} }); }
  };
  const document = {
    addEventListener(type, fn) { listeners[type] = fn; },
    querySelector: () => null,
    querySelectorAll: selector => selector === '[role="menu"]' ? menus : editors,
    createElement: () => ({
      setAttribute() {}, prepend() {},
      addEventListener(type, fn) { onReport = fn; }
    }),
    execCommand(command, ui, text) {
      assert.equal(document.activeElement, editor);
      assert.equal(command, "insertText");
      edits.push(text);
      return true;
    }
  };
  vm.runInNewContext(fs.readFileSync("report-menu.js", "utf8"), {
    document, AbortController, queueMicrotask, clearTimeout() {}, setTimeout() {},
    location: { pathname: inline ? `/example/status/${id}` : "/home" },
    MutationObserver: class {
      constructor(fn) { onMutation = fn; }
      observe() {}
      disconnect() {}
    },
    chrome: { runtime: { getURL: path => path } },
    XCF_DETECTION: { getAuthorHandle: () => "example" },
    window: { getSelection: () => ({ selectAllChildren() {}, collapseToEnd() {} }) }
  });
  const clickMore = () => listeners.click({ target: { closest: () => more } });
  clickMore();
  assert.equal(onMutation, undefined, "skip articles without their own valid permalink");
  timestamps.push(timestamp(`/Example/status/${id}/`, article));
  clickMore();
  menus.push({ querySelector: () => true, append(item) {
    assert.equal(item.textContent, "Report with @blocked4aireply");
  } });
  onMutation();
  return state;
}

test("report uses the selected post's native reply button and newly mounted composer", () => {
  const state = reportFixture();
  state.chooseReport();
  assert.equal(state.replyClicks, 1);
  assert.deepEqual(state.edits, []);
  state.mountEditor();
  assert.deepEqual(state.edits, ["@blocked4aireply"]);
});

test("report appends to a focused inline reply draft and avoids duplicate mentions", () => {
  for (const [draft, expected] of [["Existing draft", [" @blocked4aireply"]], ["@Blocked4AIReply", []]]) {
    const state = reportFixture({ draft, inline: true });
    state.chooseReport();
    assert.equal(state.replyClicks, 1);
    assert.deepEqual(state.edits, expected);
  }
});

test("report skips a timeline cell recycled while its menu is open", () => {
  const state = reportFixture();
  state.timestamps.pop();
  state.chooseReport();
  assert.equal(state.replyClicks, 0);
  assert.deepEqual(state.edits, []);
});
