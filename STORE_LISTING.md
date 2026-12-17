# Chrome Web Store — listing copy

Copy-paste source for the [developer dashboard](https://chrome.google.com/webstore/devconsole).
Every field below maps to a dashboard field, in the order the dashboard shows them.

Item ID: `cocohplmilpblbkoikolbhakjipccioa`

Live listing: https://chromewebstore.google.com/detail/country-filter-for-x-twit/cocohplmilpblbkoikolbhakjipccioa

---

## Build → Package

### Authorized releases

Run `python3 scripts/release.py check` locally with Python 3.10+ and Node.js 22+.
It runs the extension tests and builds an in-memory ZIP from the explicit file
list. Check the permissions, privacy policy, store disclosures, package contents
and release notes before approving a release. Update the file list and tests
when the extension changes.

For store operations, use the existing keyless publisher configuration:
set `CWS_PUBLISHER_ID`, `CWS_SERVICE_ACCOUNT` and `CWS_IMPERSONATOR` in the
environment from the publisher record. The signed-in gcloud account must
already be able to impersonate that service account. The script obtains
short-lived tokens in memory. GitHub publication requires authenticated `gh`.

1. Push the reviewed commit and matching `vX.Y.Z` tag. Both write commands
   require a clean checkout at the exact remote tag. Replace `vX.Y.Z` below
   with the actual version. Only run one release at a time.
2. Check the dashboard for an existing draft or upload first. With explicit
   authorization, `python3 scripts/release.py submit --reviewed-tag vX.Y.Z`
   uploads a newer package and submits it for normal review with automatic
   publication on approval. It stops on warnings or an unconfirmed upload.
3. Run `python3 scripts/release.py live` to check the publisher, item, full
   public rollout and actual Chrome download. This step is read-only and can
   be repeated while waiting for approval or propagation.
4. After publication, run `python3 scripts/release.py github --reviewed-tag vX.Y.Z --notes /path/to/notes.md`
   with reviewed notes outside the checkout. This repeats the live check
   before creating the GitHub Release and adding the store link. Use Chrome
   for the installable package. The extension includes X’s public web-client
   bearer token, so this step skips a separate ZIP upload.

If submission fails or times out, inspect the dashboard before taking any
further action. The script records each upload attempt under the Git common
directory as `chrome-upload-X.Y.Z`. Remove that marker only after confirming
Chrome received nothing. If a draft exists, verify the package and resolve
it in the dashboard. For an approved release, retry only the read-only check
and the GitHub step. Check for an existing GitHub release or draft before
retrying; the script never overwrites one.

### Manual packaging

Upload: `dist/country-filter-for-x-1.8.2.zip`

Rebuild after any change under `store/`:

```sh
mkdir -p dist
cd store && zip -qr ../dist/country-filter-for-x-1.8.2.zip \
  manifest.json report-menu.js reply-list.js country-catalog.js countries.js detection.js feed.js account-location.js content.js content.css \
  popup.html popup.js popup.css icons -x '.*'
```

For updates: bump `version` in `store/manifest.json` first (the store rejects
re-uploads of an existing version number), rename the zip to match.

Fields on the Package tab that need no action:

| Field | Meaning |
|---|---|
| Version / Item type / Permissions | derived automatically from the uploaded zip |
| CRX file / Public key | Google signs and packages the zip itself; nothing to provide |
| Verified CRX uploads (Opt in) | optional supply-chain feature — skip; it requires signing every future upload with your own key |

---

## Access → Test instructions (optional, speeds up review)

```
1. Load the extension and open the Home timeline on https://x.com or https://pro.x.com (a logged-in account is required for account-country lookups).
2. Click the extension icon in the toolbar.
3. On the Regions tab, check South Asia — matching accounts disappear from For You and selected topic tabs such as Software, Tech, and AI. On the Countries tab, search for India and check it to suppress India alone.
4. Leave the optional AI replies filter off. Switch to Following, Notifications, an opened conversation, a profile, or search: those surfaces remain untouched.
5. Back in a recommended Home feed, the signed-in account's own posts and posts mentioning it remain visible automatically. Username exceptions and accounts you follow remain visible too.
6. Open the AI replies tab. Turn on “Hide listed AI reply accounts” and verify the download status. This filter works independently of country selections. Turn it off to restore listed posts.
7. Open a reply’s More menu and choose “Report with @blocked4aireply”. Verify X opens its native composer in the same tab for that exact post with the tag filled in, then close the composer.
8. Detection checks X's "Account based in" metadata first, then falls back to profile location and conservative on-page signals. Weak and conflicting evidence stays visible.
```

---

## Store listing tab

### Title (from package — edit in `store/manifest.json`, not the dashboard)

```
Country Filter for X (Twitter)
```

### Summary (from package — edit in `store/manifest.json`, max 132 chars)

```
Hide posts from selected countries or regions in X's recommended Home feeds.
```

### Description

```
Hide posts from countries or regions you pick — a simple blocklist for X's recommended Home feeds.

Choose a region or search the complete country-and-area catalog in the popup, and matching posts disappear from For You and selected topic tabs such as Software, Tech, and AI. Country filters leave Following, notifications, conversations, profiles, and search untouched. Uncheck a filter and the posts come right back. Selecting a region suppresses both broad X region labels and exact countries within that region.

HOW IT WORKS
The extension protects your signed-in account, checks manual username exceptions, and checks whether you follow an account before hiding it. It then uses X's public "Account based in" metadata for post authors. Both exact countries and broad regions such as "South Asia" are supported, with public profile location and conservative on-page signals as fallbacks. A single keyword and weak or conflicting evidence stay visible.

PRIVACY
No analytics, no tracking, and no developer-controlled servers. The signed-in username and public author handles are read only from X; results are cached locally with shorter lifetimes for profile-only and empty lookups, and scoped to the signed-in username. Your settings stay in your browser, and post filtering runs on x.com, pro.x.com, and twitter.com.

FEATURES
• 10 regions and 249 countries and areas, with instant search
• Country filters skip your own posts
• Country filters skip posts that mention you directly
• Username exceptions override every country and region filter
• Protect followed accounts from country filters
• Works in X and X Pro's For You and selected topic feeds
• Works in every X display language
• Optional: hide posts and replies across X using the hourly updated list from Blocked for AI Reply (https://blockedforaireply.com/)
• Report a suspected AI reply from its menu. X fills in @blocked4aireply for you. Press Reply to send the report.
• Confidence scoring reduces false positives
• Live counts for selected regions and countries
• “Clear countries & regions” resets location selections
• Open source: github.com/apoorvdarshan/x-country-filter
```

### Category

```
Social Networking
```

(Dashboard label, under the LIFESTYLE group. Google's docs call it
"Social Media & Networking" but the actual dropdown says "Social Networking".)

### Language

```
English
```

### Graphic assets

| Asset | File | Notes |
|---|---|---|
| Store icon | `store-assets/store-icon-128.png` | 128×128 prohibition-mark logo with transparent outer corners |
| Screenshot 1 (hero, upload first) | `store-assets/screenshot-1-hero-1280x800.png` | Regions tab with South Asia selected |
| Screenshot 2 (choices) | `store-assets/screenshot-2-choices-1280x800.png` | Countries tab showing search results and selections |
| Screenshot 3 (exceptions) | `store-assets/screenshot-3-exceptions-1280x800.png` | signed-in account, followed accounts, and username exceptions |
| Screenshot 4 (AI replies) | `store-assets/screenshot-4-ai-replies-1280x800.png` | optional community list and source credit |
| Screenshot 5 (reporting) | `store-assets/screenshot-5-reporting-1280x800.png` | 1.8.0 artwork showing the former reporting workflow |
| Small promo tile (optional) | — not made yet | 440×280 PNG, improves discovery placement |

### Global assets

| Field | Value |
|---|---|
| Global promo video (YouTube URL) | leave empty |
| Marquee promo tile (1400×560) | leave empty (optional; only used if featured) |

### Additional fields

| Field | Value |
|---|---|
| Official URL | `None` — requires verifying site ownership in Google Search Console; GitHub repos can't be verified. Homepage URL below covers it. |
| Homepage URL | `https://apoorvdarshan.com` |
| Support URL | `https://github.com/apoorvdarshan/x-country-filter/issues` |
| Mature content | leave **unchecked** — no sexual content, strong language, violence, or drugs/alcohol focus |
| Item support visibility | either is fine; ON shows a support tab pointing at the URLs above |

---

## Privacy tab

`alarms` schedules hourly refreshes of the optional public account list. The blockedforaireply.com host permission allows the extension worker to download `/api/usernames.txt` without cookies when enabled. No post contents or viewed handles are sent during refresh. Reporting opens the selected post’s native reply composer on the current page and adds @blocked4aireply. Users send the reply themselves.

### Single purpose

```
Filters posts on X and X Pro using selected countries or regions, or an optional community-maintained list of AI reply accounts. Users can tag @blocked4aireply in a reply on X to suggest an account for review.
```

### Permission justification — `storage`

```
Saves the user's settings: the on/off state, countries or regions chosen to hide, username exceptions, and the followed-account protection preference. The signed-in username is kept only in local extension storage to scope cached results, alongside X's translated Home timeline label so X Pro columns are recognized in any language. Synced settings follow the user's Chrome profile.
```

### Permission justification — host permission (x.com, pro.x.com, twitter.com content scripts)

```
The extension needs to run on x.com, pro.x.com, and twitter.com to identify the signed-in username, read post author handles, request those authors' public "Account based in," profile-location, and followed-account relationship metadata from X's own API, inspect displayed post text and language as fallback signals, and hide posts matching the user's filters unless an exception applies. The post filter does not run anywhere else and sends nothing to a developer-controlled server.
```

### Are you using remote code?

Select **"No, I am not using Remote code"** — all JS ships inside the package;
there are no external `<script>` tags, remote modules, or `eval` of fetched code.
Leave the justification box empty.

### Data usage

"What user data do you plan to collect" — check **Website content** because the
extension processes the signed-in X username, public X author handles, account-country/profile-location
metadata, and whether the logged-in user follows an author. Leave the other categories unchecked; it does not collect the user's
precise location, authentication information, browsing history, communications,
or financial/health information.

Website content use justification:

```
The signed-in X username is read from X to protect the user's own posts and scope local caches. Public X author handles are sent only to X's own API to retrieve public account-country, profile-location, and followed-account relationship metadata needed to filter posts and honor exceptions. Results are cached locally for up to 24 hours. Nothing is sent to the developer, used for analytics or advertising, sold, or shared with another service.
```

Certify all three disclosures:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL

```
https://github.com/apoorvdarshan/x-country-filter/blob/master/PRIVACY.md
```

---

## Distribution tab

| Field | Value |
|---|---|
| Payments | **Free of charge** (no in-app purchases) |
| Visibility | **Public** |
| Distribution | **All regions** |

---

## Submission checklist

- [ ] Zip uploaded (Package tab shows title + summary from manifest)
- [ ] Description, category, language filled
- [ ] Store icon uploaded (128×128)
- [ ] All five 1280×800 screenshots uploaded, hero first
- [ ] Privacy tab: purpose, 2 justifications, Website content disclosure, policy URL
- [ ] Distribution: public, all regions
- [ ] "Submit for review" (first review typically takes a few days)

### If a reviewer objects to the name

Drop "(Twitter)" from `name` in `store/manifest.json`, rebuild the zip, re-upload.
The "[Function] for [Brand]" pattern ("Country Filter for X") is explicitly allowed
by Google's branding guidelines.
