// Only handle links opened with the extension's explicit report fragment.
(() => {
  const url = new URLSearchParams(location.hash.slice(1)).get("report-reply");
  if (!/^https:\/\/x\.com\/[a-z0-9_]{1,15}\/status\/\d+$/i.test(url || "")) return;
  function fillForm() {
    const trigger = document.querySelector("button[data-report]");
    const input = document.querySelector("#report-url");
    if (!trigger || !input) return false;
    trigger.click();
    input.value = url;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }
  if (!fillForm()) {
    const observer = new MutationObserver(() => {
      if (fillForm()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 10000);
  }
})();
