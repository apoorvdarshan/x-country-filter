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
    const timestamp = [...article.querySelectorAll("a[href] time")].find(time => {
      const link = time.closest("a");
      return link.closest('article[data-testid="tweet"]') === article &&
        new RegExp(`^/${author}/status/\\d+/?$`, "i").test(link.pathname);
    });
    if (!timestamp) return;
    const url = "https://x.com" + timestamp.closest("a").pathname.replace(/\/$/, "");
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
      button.textContent = "Report to Blocked for AI Reply";
      const logo = document.createElement("img");
      logo.src = chrome.runtime.getURL("icons/blocked-for-ai-reply.svg");
      logo.alt = "";
      logo.width = logo.height = 22;
      button.prepend(logo);
      button.addEventListener("click", e => {
        e.stopPropagation();
        window.open("https://blockedforaireply.com/#report-reply=" + encodeURIComponent(url),
          "_blank", "noopener,noreferrer");
        more.click();
      });
      menu.append(button);
    }
    observer = new MutationObserver(addItem);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = setTimeout(stopWaiting, 3000);
  }, true);
})();
