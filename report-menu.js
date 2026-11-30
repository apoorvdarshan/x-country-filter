// X mounts its menu outside the article. Bind it to the initiating More
// button before X handles the click, never to the last article in view.
(() => {
  let observer;
  let timer;
  function stopWaiting() {
    observer?.disconnect();
    clearTimeout(timer);
  }

  document.addEventListener("click", event => {
    stopWaiting();
    const more = event.target.closest?.('[data-testid="caret"]');
    const article = more?.closest('article[data-testid="tweet"]');
    if (!article) return;
    const author = XCF_DETECTION.getAuthorHandle(article);
    if (!author) return;
    const permalink = new RegExp(`^/${author}/status/(\\d+)/?$`, "i");
    let postId;
    for (const time of article.querySelectorAll("a[href] time")) {
      const link = time.closest("a");
      if (link.closest('article[data-testid="tweet"]') !== article) continue;
      const match = permalink.exec(link.pathname);
      if (match) {
        postId = match[1];
        break;
      }
    }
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
        const intent = new URL("https://x.com/intent/tweet");
        intent.searchParams.set("in_reply_to", postId);
        intent.searchParams.set("text", "@blocked4aireply");
        window.open(intent.href, "_blank", "noopener,noreferrer");
        more.click();
      });
      menu.append(button);
    }
    observer = new MutationObserver(addItem);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = setTimeout(stopWaiting, 3000);
  }, true);
})();
