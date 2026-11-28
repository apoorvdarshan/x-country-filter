// Shared country-detection engine. It combines independent signals, rejects
// weak or conflicting evidence, and keeps DOM extraction separate from hiding.

globalThis.XCF_DETECTION = (() => {
  "use strict";

  const MIN_CONFIDENCE = 65;
  const MIN_MARGIN = 20;
  const COUNTRY_CODES = new Set(Object.keys(COUNTRY_DB));
  const RESERVED_PATHS = new Set([
    "compose", "explore", "home", "i", "login", "logout", "messages",
    "notifications", "privacy", "search", "settings", "signup", "tos"
  ]);

  function wordRegex(value) {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, "iu");
  }

  const keywordRegexes = new Map();
  const placeRegexes = new Map();
  const handleCountries = new Map();
  const languageCountries = new Map();
  const accountCountryLabels = new Map();
  const accountRegionLabels = new Map();
  const countryRegions = new Map();
  const REGION_CODES = new Set(Object.keys(REGION_DB));

  // Each matcher keeps a lowercase copy so a cheap substring check can skip
  // the regex for the many terms that cannot appear in the text.
  function matcher(term) {
    return [term, wordRegex(term), term.toLowerCase()];
  }

  for (const [country, data] of Object.entries(COUNTRY_DB)) {
    keywordRegexes.set(country, data.keywords.map(matcher));
    placeRegexes.set(country, (data.places || []).map(matcher));
    for (const handle of data.handles) handleCountries.set(handle, country);
    for (const language of data.langs) {
      const owners = languageCountries.get(language) || [];
      owners.push(country);
      languageCountries.set(language, owners);
    }
    accountCountryLabels.set(normalizeCountryLabel(data.name), country);
    for (const alias of data.aliases || []) {
      accountCountryLabels.set(normalizeCountryLabel(alias), country);
    }
  }

  // X normally returns a canonical country name, but a few labels differ from
  // the short display names used in the popup.
  const ACCOUNT_COUNTRY_ALIASES = {
    "great britain": "GB",
    "korea, republic of": "KR",
    "republic of korea": "KR",
    "u.a.e": "AE",
    "united arab emirates": "AE",
    "united states of america": "US",
    "u.s": "US",
    "u.s.a": "US"
  };
  for (const [label, country] of Object.entries(ACCOUNT_COUNTRY_ALIASES)) {
    accountCountryLabels.set(normalizeCountryLabel(label), country);
  }
  for (const [region, data] of Object.entries(REGION_DB)) {
    accountRegionLabels.set(normalizeCountryLabel(data.name), region);
    for (const label of data.labels) {
      accountRegionLabels.set(normalizeCountryLabel(label), region);
    }
    for (const country of data.countries) countryRegions.set(country, region);
  }

  const US_STATE_RE = /(?:,\s*|\s)(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\s*$/i;

  function normalizeCountryLabel(value) {
    return String(value || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/['’`]/g, " ")
      .replace(/[._-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function handleFromHref(href) {
    if (!href) return null;
    try {
      const path = new URL(href, "https://x.com").pathname;
      const statusMatch = path.match(/^\/([A-Za-z0-9_]{1,15})\/status\/\d+/);
      if (statusMatch) return statusMatch[1].toLowerCase();
      const profileMatch = path.match(/^\/([A-Za-z0-9_]{1,15})\/?$/);
      if (!profileMatch) return null;
      const handle = profileMatch[1].toLowerCase();
      return RESERVED_PATHS.has(handle) ? null : handle;
    } catch {
      return null;
    }
  }

  function normalizeHandle(value) {
    let handle = String(value || "").trim();
    handle = handle.replace(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i, "");
    handle = handle.replace(/^@/, "").split(/[/?#]/)[0];
    return /^[A-Za-z0-9_]{1,15}$/.test(handle) ? handle.toLowerCase() : null;
  }

  function extractMentionedHandles(article, text = "") {
    const handles = new Set();
    const mentionRegex = /@([A-Za-z0-9_]{1,15})(?![A-Za-z0-9_])/g;
    for (const match of String(text || "").matchAll(mentionRegex)) {
      const handle = normalizeHandle(match[1]);
      if (handle) handles.add(handle);
    }

    // X renders both inline mentions and the "Replying to @username" context
    // as direct profile links. Reading those links covers notifications and
    // reply threads even when the reply target is outside tweetText.
    if (article && typeof article.querySelectorAll === "function") {
      for (const link of article.querySelectorAll('a[href]')) {
        const label = String(link.textContent || "").trim();
        const labelMatch = label.match(/^@([A-Za-z0-9_]{1,15})$/);
        const hrefHandle = handleFromHref(link.getAttribute("href"));
        if (labelMatch && hrefHandle === normalizeHandle(labelMatch[1])) {
          handles.add(hrefHandle);
        }
      }
    }
    return [...handles];
  }

  // Resolve the author from the displayed identity before considering nested
  // status links from reply parents or quoted posts.
  function getAuthorHandle(article) {
    let handle = null;
    const userName = article.querySelector('div[data-testid="User-Name"]');
    if (userName) {
      for (const link of userName.querySelectorAll("a[href]")) {
        handle = handleFromHref(link.getAttribute("href"));
        if (handle) break;
      }
    }

    // The displayed User-Name is the safest author boundary for replies that
    // X surfaces beneath a parent post. Fall back to the first permalink for
    // compact cards where X omits that container.
    if (!handle) {
      for (const link of article.querySelectorAll('a[href*="/status/"]')) {
        handle = handleFromHref(link.getAttribute("href"));
        if (handle) break;
      }
    }
    return handle;
  }

  function getTweetData(article) {
    const handle = getAuthorHandle(article);
    const textElement = article.querySelector('div[data-testid="tweetText"]');
    const text = textElement ? textElement.textContent || "" : "";
    return {
      handle,
      text,
      lang: textElement ? textElement.getAttribute("lang") : null,
      mentionedHandles: extractMentionedHandles(article, text)
    };
  }

  function resolveLocationToCountry(location) {
    if (!location) return { country: null, matchedPlace: null };

    // A conventional trailing state abbreviation is stronger than a city name;
    // for example, "Paris, TX" should not resolve to France.
    if (US_STATE_RE.test(location)) {
      return { country: "US", matchedPlace: "US state abbreviation" };
    }

    let bestCountry = null;
    let bestPlace = null;
    const lowerLocation = location.toLowerCase();
    for (const [country, places] of placeRegexes) {
      for (const [place, regex, lowerPlace] of places) {
        if ((!bestPlace || place.length > bestPlace.length) &&
            lowerLocation.includes(lowerPlace) && regex.test(location)) {
          bestCountry = country;
          bestPlace = place;
        }
      }
    }
    return { country: bestCountry, matchedPlace: bestPlace };
  }

  // `account_based_in` can contain either a country or a broad region. Keep the
  // two separate so a country filter never guesses from a regional label.
  function resolveAccountBasedIn(value) {
    const label = normalizeCountryLabel(value);
    const country = accountCountryLabels.get(label) || null;
    const region = country
      ? countryRegions.get(country) || null
      : accountRegionLabels.get(label) || null;
    return {
      country,
      region,
      matchedPlace: country || region ? String(value).trim() : null
    };
  }

  function regionForCountry(country) {
    return countryRegions.get(country) || null;
  }

  function extractAccountBasedIn(payload) {
    const data = payload && payload.data;
    const result = data && (
      (data.user_result_by_screen_name && data.user_result_by_screen_name.result) ||
      (data.user_result && data.user_result.result) ||
      (data.user && data.user.result)
    );
    const about = result && (
      result.about_profile ||
      result.aboutProfile ||
      (result.aboutModule && (result.aboutModule.about_profile || result.aboutModule.aboutProfile))
    );
    const value = about && (about.account_based_in || about.accountBasedIn);
    return typeof value === "string" ? value.trim() : "";
  }

  function addEvidence(scores, country, points, reason) {
    if (!country || !COUNTRY_CODES.has(country)) return;
    const entry = scores.get(country) || { country, score: 0, reasons: [] };
    entry.score = Math.min(100, entry.score + points);
    entry.reasons.push(reason);
    scores.set(country, entry);
  }

  function detectCountry({
    handle,
    text,
    lang,
    accountCountry = null,
    accountReason = null,
    locationCountry = null,
    locationReason = null
  }) {
    const scores = new Map();

    // X's dedicated account metadata is the strongest available signal. It
    // describes the account itself, unlike post text or a self-written bio.
    if (accountCountry && COUNTRY_CODES.has(accountCountry)) {
      return {
        country: accountCountry,
        confidence: 100,
        reasons: [accountReason || "X account-based country"],
        ambiguous: false,
        candidates: [{
          country: accountCountry,
          score: 100,
          reasons: [accountReason || "X account-based country"]
        }]
      };
    }

    if (locationCountry) {
      addEvidence(scores, locationCountry, 100, locationReason || "profile location");
    }

    if (handle) {
      const handleCountry = handleCountries.get(handle.toLowerCase());
      if (handleCountry) addEvidence(scores, handleCountry, 90, `known account @${handle}`);
    }

    if (text) {
      const lowerText = text.toLowerCase();
      for (const [country, keywords] of keywordRegexes) {
        const matches = keywords
          .filter(([, regex, lowerKeyword]) => lowerText.includes(lowerKeyword) && regex.test(text))
          .map(([keyword]) => keyword);
        if (matches.length) {
          const points = Math.min(65, 35 + (matches.length - 1) * 15);
          addEvidence(scores, country, points, `post keywords: ${matches.join(", ")}`);
        }
      }
    }

    if (lang) {
      const baseLanguage = lang.split("-")[0].toLowerCase();
      const owners = languageCountries.get(baseLanguage) || [];
      if (baseLanguage !== "en" && owners.length === 1) {
        addEvidence(scores, owners[0], 25, `post language: ${baseLanguage}`);
      }
    }

    const candidates = [...scores.values()].sort((a, b) => b.score - a.score);
    const top = candidates[0] || null;
    const runnerUp = candidates[1] || null;
    const ambiguous = Boolean(top && runnerUp && top.score - runnerUp.score < MIN_MARGIN);
    const accepted = Boolean(top && top.score >= MIN_CONFIDENCE && !ambiguous);

    return {
      country: accepted ? top.country : null,
      confidence: top ? top.score : 0,
      reasons: top ? top.reasons : [],
      ambiguous,
      candidates
    };
  }

  function normalizeSettings(value) {
    const source = value && typeof value === "object" ? value : {};
    const hidden = Array.isArray(source.hidden)
      ? [...new Set(source.hidden.filter(country => COUNTRY_CODES.has(country)))]
      : [];
    const hiddenRegions = Array.isArray(source.hiddenRegions)
      ? [...new Set(source.hiddenRegions.filter(region => REGION_CODES.has(region)))]
      : [];
    const exemptHandles = Array.isArray(source.exemptHandles)
      ? [...new Set(source.exemptHandles.map(normalizeHandle).filter(Boolean))].slice(0, 200)
      : [];
    return {
      enabled: typeof source.enabled === "boolean" ? source.enabled : true,
      hideListedReplies: source.hideListedReplies === true,
      hidden,
      hiddenRegions,
      exemptHandles,
      protectFollowing: typeof source.protectFollowing === "boolean"
        ? source.protectFollowing
        : true
    };
  }

  function exemptionReason(
    handle,
    following,
    settings,
    viewerHandle = null,
    mentionedHandles = []
  ) {
    const normalized = normalizeHandle(handle);
    const viewer = normalizeHandle(viewerHandle);
    if (normalized && normalized === viewer) return "your signed-in account";
    if (viewer && Array.isArray(mentionedHandles) &&
        mentionedHandles.some(mentioned => normalizeHandle(mentioned) === viewer)) {
      return "mentions your signed-in account";
    }
    if (normalized && settings.exemptHandles.includes(normalized)) return "username exception";
    if (following === true && settings.protectFollowing) return "account you follow";
    return null;
  }

  function isBlockedLocation(country, region, settings) {
    return Boolean(
      (country && settings.hidden.includes(country)) ||
      (region && settings.hiddenRegions.includes(region))
    );
  }

  return {
    MIN_CONFIDENCE,
    detectCountry,
    extractMentionedHandles,
    extractAccountBasedIn,
    getAuthorHandle,
    getTweetData,
    handleFromHref,
    isBlockedLocation,
    exemptionReason,
    normalizeHandle,
    normalizeSettings,
    regionForCountry,
    resolveAccountBasedIn,
    resolveLocationToCountry
  };
})();
