const DEFAULTS = {
  hideListedReplies: false,
  enabled: true,
  hidden: [],
  hiddenRegions: [],
  exemptHandles: [],
  protectFollowing: true
};

const $ = id => document.getElementById(id);
const { normalizeHandle, normalizeSettings } = XCF_DETECTION;
let settings = normalizeSettings(DEFAULTS);
let statusTimer = null;
let settingsLoaded = false;
const countrySearchTerms = new Map();

function save(patch) {
  settings = normalizeSettings({ ...settings, ...patch });
  const normalizedPatch = Object.fromEntries(
    Object.keys(patch).map(key => [key, settings[key]])
  );
  chrome.storage.sync.set(normalizedPatch, () => {
    const failed = Boolean(chrome.runtime.lastError);
    $("save-message").textContent = failed ? "Not saved. Reopen and try again." : "Saved";
    $("status").classList.toggle("failed", failed);
    $("status").classList.add("show");
    clearTimeout(statusTimer);
    if (!failed) statusTimer = setTimeout(() => $("status").classList.remove("show"), 1200);
  });
  refresh();
}

function countLabel(count, singular, plural) {
  return count ? count + " " + (count === 1 ? singular : plural) : "";
}

function refresh() {
  const countryCount = settings.hidden.length;
  const regionCount = settings.hiddenRegions.length;
  const exceptionCount = settings.exemptHandles.length;
  const total = countryCount + regionCount;
  const summary = $("summary");

  if (!settings.enabled) {
    summary.textContent = "Paused · You can still edit your filters";
    summary.classList.remove("active");
  } else if (total === 0) {
    summary.textContent = settings.hideListedReplies ? "Filtering listed AI reply accounts" : "Choose a filter to hide posts";
    summary.classList.toggle("active", settings.hideListedReplies);
  } else {
    summary.textContent = "Filtering: " + [
      countLabel(regionCount, "region", "regions"),
      countLabel(countryCount, "country", "countries"),
      settings.hideListedReplies ? "AI reply list" : ""
    ].filter(Boolean).join(" · ");
    summary.classList.add("active");
  }

  for (const [id, count] of [["region-count", regionCount], ["country-count", countryCount]]) {
    $(id).textContent = String(count);
    $(id).hidden = count === 0;
  }
  $("exception-count").textContent = String(exceptionCount);
  $("exception-count").hidden = exceptionCount === 0;
  $("protect-following").checked = settings.protectFollowing;
  $("hide-listed").checked = settings.hideListedReplies;
  $("hide-listed").closest("label").classList.toggle("on", settings.hideListedReplies);
  $("list-status").hidden = !settings.enabled || !settings.hideListedReplies;
  $("following-rule").classList.toggle("on", settings.protectFollowing);
  $("clear").hidden = total === 0;
}

function renderGrid(gridId, entries, settingKey, markerClass, markerText, sortByName = false) {
  const grid = $(gridId);
  const rows = document.createDocumentFragment();

  const orderedEntries = Object.entries(entries);
  if (sortByName) {
    orderedEntries.sort(([, first], [, second]) => first.name.localeCompare(second.name));
  }

  orderedEntries.forEach(([code, item]) => {
    const label = document.createElement("label");
    if (gridId === "countries") {
      countrySearchTerms.set(label, [code, item.name, ...(item.aliases || [])].map(normalizeSearch));
    }

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings[settingKey].includes(code);
    label.classList.toggle("on", checkbox.checked);
    checkbox.addEventListener("change", () => {
      const selected = new Set(settings[settingKey]);
      checkbox.checked ? selected.add(code) : selected.delete(code);
      label.classList.toggle("on", checkbox.checked);
      save({ [settingKey]: [...selected] });
    });

    const box = document.createElement("span");
    box.className = "box";

    const marker = document.createElement("span");
    marker.className = markerClass;
    marker.textContent = markerText(item);

    const name = document.createElement("span");
    name.className = "cname";
    name.textContent = item.name;
    name.title = item.name;

    label.append(checkbox, box, marker, name);
    rows.appendChild(label);
  });
  grid.replaceChildren(rows);
}

function normalizeSearch(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function filterCountries() {
  const query = normalizeSearch($("country-search").value.trim());
  let matches = 0;
  for (const [row, terms] of countrySearchTerms) {
    const visible = !query || terms.some(term => term.includes(query));
    if (row.hidden === visible) row.hidden = !visible;
    if (visible) matches++;
  }
  $("country-empty").hidden = matches !== 0;
}

function populatePanel(name) {
  if (!settingsLoaded) return;
  if (name === "regions" && !$("regions").firstElementChild) {
    renderGrid("regions", REGION_DB, "hiddenRegions", "region-mark", item => item.mark);
  } else if (name === "countries" && !countrySearchTerms.size) {
    renderGrid("countries", COUNTRY_DB, "hidden", "flag", item => item.flag, true);
    filterCountries();
  } else if (name === "exceptions" && !$("exceptions").firstElementChild) {
    renderExceptions();
  }
}

function renderExceptions() {
  const list = $("exceptions");
  list.innerHTML = "";
  if (settings.exemptHandles.length === 0) {
    const empty = document.createElement("p");
    empty.className = "exception-empty";
    empty.textContent = "No username exceptions yet.";
    list.appendChild(empty);
    return;
  }

  [...settings.exemptHandles].sort().forEach(handle => {
    const row = document.createElement("div");
    row.className = "exception-row";

    const name = document.createElement("span");
    name.textContent = "@" + handle;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "exception-remove";
    remove.setAttribute("aria-label", "Remove @" + handle);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      save({ exemptHandles: settings.exemptHandles.filter(item => item !== handle) });
      renderExceptions();
    });

    row.append(name, remove);
    list.appendChild(row);
  });
}

function showPanel(name) {
  document.querySelectorAll(".filter-tab").forEach(tab => {
    const active = tab.dataset.panel === name;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    $(tab.getAttribute("aria-controls")).hidden = !active;
  });
  populatePanel(name);
}

const tabs = [...document.querySelectorAll(".filter-tab")];
showPanel("regions");
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showPanel(tab.dataset.panel));
  tab.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    next.focus();
    showPanel(next.dataset.panel);
  });
});

chrome.storage.sync.get(DEFAULTS, value => {
  settings = normalizeSettings(value);
  $("enabled").checked = settings.enabled;
  settingsLoaded = true;
  populatePanel(document.querySelector(".filter-tab.active").dataset.panel);
  refresh();
});

$("enabled").addEventListener("change", event => save({ enabled: event.target.checked }));
$("hide-listed").addEventListener("change", event => save({ hideListedReplies: event.target.checked }));

function showListStatus() {
  chrome.storage.local.get(["replyListUpdated", "replyListFailed"], state => {
    const updated = state.replyListUpdated
      ? "Last updated: " + new Date(state.replyListUpdated).toLocaleString() + "."
      : "Waiting for first download.";
    $("list-status").textContent = (state.replyListFailed ? "Refresh failed. " : "") + updated;
  });
}
showListStatus();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.replyListUpdated || changes.replyListFailed)) showListStatus();
});

$("protect-following").addEventListener("change", event => {
  save({ protectFollowing: event.target.checked });
});

$("exception-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = $("exception-input");
  const error = $("exception-error");
  const handle = normalizeHandle(input.value);

  if (!handle) {
    error.textContent = "Enter a valid X username.";
    error.hidden = false;
    return;
  }
  if (settings.exemptHandles.includes(handle)) {
    error.textContent = "@" + handle + " is already an exception.";
    error.hidden = false;
    return;
  }
  if (settings.exemptHandles.length >= 200) {
    error.textContent = "You can save up to 200 username exceptions.";
    error.hidden = false;
    return;
  }

  error.hidden = true;
  input.value = "";
  save({ exemptHandles: [...settings.exemptHandles, handle] });
  renderExceptions();
  input.focus();
});

$("exception-input").addEventListener("input", () => {
  $("exception-error").hidden = true;
});

$("country-search").addEventListener("input", filterCountries);
$("reset-search").addEventListener("click", () => {
  const search = $("country-search");
  search.value = "";
  filterCountries();
  search.focus();
});

$("clear").addEventListener("click", () => {
  save({ hidden: [], hiddenRegions: [] });
  for (const checkbox of document.querySelectorAll(".grid input:checked")) {
    checkbox.checked = false;
    checkbox.closest("label").classList.remove("on");
  }
});
