// X mounts its menu outside the article. Bind it to the initiating More
// button before X handles the click, never to the last article in view.
(() => {
  let observer;
  let timer;
  function stopWaiting() {
    observer?.disconnect();
    clearTimeout(timer);
  }

  const articleSelector = 'article[data-testid="tweet"]';
  const editorSelector = '[contenteditable="true"][data-testid^="tweetTextarea_"]';
  const mention = "@blocked4aireply";

  function postIdFor(article) {
    const author = XCF_DETECTION.getAuthorHandle(article);
    if (!author) return null;
    const permalink = new RegExp(`^/${author}/status/(\\d+)/?$`, "i");
    for (const time of article.querySelectorAll("a[href] time")) {
      const link = time.closest("a");
      if (link.closest(articleSelector) !== article) continue;
      const match = permalink.exec(link.pathname);
      if (match) return match[1];
    }
    return null;
  }

  function openReply(reply, postId) {
    const existing = new Set(document.querySelectorAll(editorSelector));
    const previouslyFocused = document.activeElement?.closest(editorSelector);
    const listeners = new AbortController();
    const observer = new MutationObserver(fillReply);
    const timeout = setTimeout(stop, 3000);
    function stop() {
      observer.disconnect();
      listeners.abort();
      clearTimeout(timeout);
    }
    function fillReply() {
      if (listeners.signal.aborted) return;
      const active = document.activeElement?.closest(editorSelector);
      const onSelectedPost = location.pathname.match(/\/status\/(\d+)\/?$/)?.[1] === postId;
      // X may focus an existing inline editor on a conversation page.
      // In a timeline it normally mounts a fresh reply dialog.
      const dialogEditors = [...document.querySelectorAll(editorSelector)].filter(editor =>
        !existing.has(editor) && editor.closest('[role="dialog"]'));
      let editor = null;
      const focusedInlineReply = onSelectedPost && active !== previouslyFocused && !active?.closest('[role="dialog"]');
      if (active && (!existing.has(active) || focusedInlineReply)) {
        editor = active;
      } else if (dialogEditors.length === 1) {
        editor = dialogEditors[0];
      }
      if (!editor) return;
      stop();
      const draft = editor.textContent.trimEnd();
      if (/@blocked4aireply(?![a-z0-9_])/i.test(draft)) return;
      editor.focus();
      const selection = window.getSelection();
      selection.selectAllChildren(editor);
      selection.collapseToEnd();
      // A native edit updates X's editor state as well as the visible text.
      document.execCommand("insertText", false, (draft ? " " : "") + mention);
    }
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("focusin", () => queueMicrotask(fillReply), { signal: listeners.signal });
    for (const event of ["pointerdown", "keydown"]) {
      document.addEventListener(event, stop, { capture: true, signal: listeners.signal });
    }
    reply.click();
    if (!listeners.signal.aborted) fillReply();
  }

  document.addEventListener("click", event => {
    stopWaiting();
    const more = event.target.closest?.('[data-testid="caret"]');
    const article = more?.closest(articleSelector);
    if (!article) return;
    const postId = postIdFor(article);
    if (!postId) return;
    const existing = new Set(document.querySelectorAll('[role="menu"]'));
    function addItem() {
      const menu = [...document.querySelectorAll('[role="menu"]')].find(node =>
        !existing.has(node) && node.querySelector('[role="menuitem"]'));
      if (!menu) return;
      stopWaiting();
      const button = document.createElement("button");
      button.type = "button";
      button.className = "xcf-report-item";
      button.setAttribute("role", "menuitem");
      button.textContent = "Report with @blocked4aireply";
      const logo = document.createElement("img");
      logo.src = chrome.runtime.getURL("icons/blocked-for-ai-reply.svg");
      logo.alt = "";
      logo.width = logo.height = 22;
      button.prepend(logo);
      button.addEventListener("click", e => {
        e.stopPropagation();
        const reply = [...article.querySelectorAll('[data-testid="reply"]')].find(node =>
          node.closest(articleSelector) === article);
        const dismiss = document.querySelector('[data-testid="mask"]') || more;
        dismiss.click();
        if (reply?.isConnected && postIdFor(article) === postId) openReply(reply, postId);
      });
      menu.append(button);
    }
    observer = new MutationObserver(addItem);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = setTimeout(stopWaiting, 3000);
  }, true);
})();
