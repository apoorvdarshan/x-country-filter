<p align="center">
  <img src="store-assets/store-icon-128.png" width="128" height="128" alt="Country Filter for X logo">
</p>

<h1 align="center">Country Filter for X</h1>

<p align="center">
  <strong>Filter recommended Home feeds by country or region across X and X Pro.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/country-filter-for-x-twit/cocohplmilpblbkoikolbhakjipccioa"><img src="https://img.shields.io/badge/Chrome%20Web%20Store-Install-1d9bf0?logo=googlechrome&logoColor=white" alt="Install from the Chrome Web Store"></a>
  <a href="https://www.producthunt.com/products/country-filter-for-x-2"><img src="https://img.shields.io/badge/Product%20Hunt-Upvote-DA552F?logo=producthunt&logoColor=white" alt="Upvote on Product Hunt"></a>
  <a href="https://github.com/apoorvdarshan/x-country-filter/stargazers"><img src="https://img.shields.io/github/stars/apoorvdarshan/x-country-filter?style=flat&logo=github&label=Stars" alt="GitHub stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-22c55e" alt="MIT license"></a>
</p>

Choose which countries or regions to hide in **For You** and Home topic tabs
like Software, Tech, and AI. Country filters leave **Following**, notifications,
opened conversations, profiles, and search results alone.

## Try it in Chrome

1. [Install from the Chrome Web Store](https://chromewebstore.google.com/detail/country-filter-for-x-twit/cocohplmilpblbkoikolbhakjipccioa) and open [X](https://x.com/home) or [X Pro](https://pro.x.com/) while signed in.
2. Click **X Country Filter** in Chrome’s extensions menu. Search **Countries** for a single country or choose a group under **Regions**. Changes save automatically.
3. In **Exceptions**, leave **Accounts you follow** on to keep their posts in recommendations. To keep another author visible, enter their username and click **Add**.
4. Open **For You**. Use the switch at the top of the popup to compare your feed with all filters on or off. **Clear countries & regions** removes just the location selections.

<p align="center">
  <img src="store-assets/screenshot-1-hero-1280x800.png" width="100%" alt="Country Filter for X hides posts from chosen countries and regions in the For You feed">
</p>

## Which posts get hidden?

| Filter | Where it works | What it hides |
| --- | --- | --- |
| **Countries** and **Regions** | Recommended Home feeds | Confident location matches, subject to your exceptions. |
| **AI replies** (off by default) | Posts and replies across X | Authors on the community list, even if they’re covered by country exceptions. |

Country filters always keep your own posts and direct mentions of you visible.
They also skip saved usernames and, when protected, accounts you follow.

**Country or region?** Choose **India** to hide India matches. Choose **South Asia**
to also hide other countries in that group and accounts X labels only as
`Account based in: South Asia`. X’s location is an estimate, so a match
doesn’t establish anyone’s nationality or current residence.

The searchable catalog covers 249 countries and areas across 10 regions. Its
geographic grouping is based on the [United Nations M49 standard](https://unstats.un.org/unsd/methodology/m49/overview/)
and adapted to the extension's region labels, with Taiwan and Kosovo included
for labels commonly shown on X.

### Optional AI reply filter

Under **AI replies**, turn on **Hide listed AI reply accounts** to match usernames
against [Blocked for AI Reply](https://blockedforaireply.com/). This works even
with no countries selected. The extension downloads the public list when enabled
and hourly thereafter, matches authors locally, and keeps the last successful
list if an update fails. Turning it off restores posts hidden by this filter.
Your X block list never changes.

**Reporting a reply:** Choose **⋯ → Report with @blocked4aireply** on the reply.
X opens its reply composer on the same page with the mention filled in.
**Pressing Reply publishes the mention from your X account** with the visibility
X allows. Blocked for AI Reply checks mentions hourly and reviews reports
before adding accounts.

<details>
<summary>See the country picker, exceptions, AI reply settings, and report menu</summary>

<table>
  <tr>
    <td width="50%">
      <img src="store-assets/screenshot-2-choices-1280x800.png" width="100%" alt="249 countries and 10 regions, with country search">
    </td>
    <td width="50%">
      <img src="store-assets/screenshot-3-exceptions-1280x800.png" width="100%" alt="Exceptions tab showing followed accounts and a saved username">
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="store-assets/screenshot-4-ai-replies-1280x800.png" width="100%" alt="AI replies tab with the optional Blocked for AI Reply community list">
    </td>
    <td width="50%">
      <img src="store-assets/screenshot-5-reporting-1280x800.png" width="100%" alt="Report to Blocked for AI Reply from a post menu">
    </td>
  </tr>
</table>

</details>

## How detection works

The extension combines independent signals into a confidence score:

1. **X's "Account based in" value** (strongest) — fetched from X's own
   `AboutAccountQuery`. Both exact countries and broad regions such as "South
   Asia" are recognized. Results are cached locally for up to 24 hours.
2. **Author's public profile location** — used as a fallback and mapped from
   free text ("Bengaluru, India" → IN, "San Francisco, CA" → US, "東京" → JP).
   Every catalog country supports exact names and common aliases; the original
   hand-tuned countries also recognize major cities and native-script names.
   An opened profile's visible location and Follow/Following button are
   remembered for that author's Home-feed posts right away, while X's
   "Account based in" value is still looked up.
3. **Known accounts** — lists of well-known tech-news handles per country in `countries.js`
4. **Keywords** — country/city/company names in the post text (word-boundary matched)
5. **Post language** — scored only when the language maps to exactly one country
   in the database (ja → Japan, ko → South Korea...). English is never scored.

A single keyword or language never hides a post by itself. Weak evidence stays
visible, and competing countries are treated as ambiguous. Account metadata
overrides weaker signals; known-author or profile-location evidence can outweigh
topic text. The final country, region, confidence, and reasons are retained
locally for debugging without being added to the page markup.

Before a matching post is hidden, the extension checks four exemptions. Posts
from the signed-in username, posts that directly mention it, and usernames saved
in the popup win immediately. When followed-account protection is enabled, the
post remains visible while X's relationship result is pending and stays visible
if you follow that author. For replies surfaced in a recommended feed, the
extension checks the displayed reply author—not the parent or quoted account—so
a reply from someone you follow stays visible even when its parent is blocked.

## Privacy and X session access

Filtering runs in your browser. Chrome stores your preferences in extension
sync storage. The optional list download exposes your IP address to the list host;
it sends no cookies, viewed usernames, or post contents. See the
[privacy policy](PRIVACY.md) for storage and reporting details.

- Requests go directly to X's `/i/api/...` endpoints from the X page. The
  browser attaches your existing X session; nothing is sent to the developer.
- Two extra headers are needed: the public bearer token of X's own web client
  (a constant shipped in their JS bundle, identical for everyone — it identifies
  the app, not you) and `x-csrf-token`, which is just your `ct0` cookie value.
- The signed-in username is read from X's own page or account-settings response.
  It is used only to protect that account's posts and scope relationship caches.
- On X Pro, the Account menu identifies the signed-in username directly, and
  authors in opened profile columns move to the front of the lookup queue.
- Visible profile evidence is cached locally and shared between open X and
  X Pro tabs for the same signed-in account.
- Visible Home-feed authors are prioritized in the lookup queue. Confirmed
  account-country results are cached for up to 24 hours, profile-only results
  for 6 hours, and empty results for 10 minutes so transient misses recover
  quickly. On HTTP 429 the extension backs off for 2 minutes. An author whose
  lookup fails three times for other reasons is skipped for 10 minutes so it
  can't stall the queue.
- X rotates its private account-location and profile operation IDs. The
  extension tries current fallbacks and reuses `AboutAccountQuery` and
  `UserByScreenName` IDs observed in X's own loaded requests, without contacting
  a developer-controlled service.
- Logged out? Lookups are skipped and the heuristic fallbacks still work.

## If X changes their API

- Primary endpoint is the `AboutAccountQuery` GraphQL call. Broad regions are
  retained directly; public profile location is the fallback when X returns no
  usable account-country or region metadata.
- Profile fallback first tries `/i/api/1.1/users/lookup.json`; if X removes it,
  the extension automatically falls back to `UserByScreenName`. These profile
  responses also provide the followed-account exemption.
- The profile GraphQL call self-heals when X adds new required feature flags (it
  parses the "features cannot be null" error and retries). Both GraphQL lookups
  also discover operation IDs already loaded by X and fall back across recent
  known IDs. If every fallback expires, add a current X web operation ID to
  `account-location.js`.
- Feed and profile detection in `feed.js` relies on X's page structure
  (`section[role="region"]` timelines, `role="tab"` Home tabs, `UserName` and
  `<id>-follow`/`<id>-unfollow` test IDs) rather than English labels. If X
  renames its `data-testid` attributes (`tweet`, `tweetText`, `User-Name`,
  `cellInnerDiv`, `primaryColumn`), the selectors in `feed.js`, `content.js`,
  and `detection.js` need updating.

## Install from source

This Manifest V3 extension needs no build step.

```sh
git clone https://github.com/apoorvdarshan/x-country-filter.git
```

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**,
and select the cloned `x-country-filter` folder. Refresh any open X or X Pro
tabs, then [choose your filters](#try-it-in-chrome).

### Customizing

- Add/edit the complete country list and region membership: `country-catalog.js`
- Add richer per-country signals: `countries.js` — `places` (profile-location matching),
  `keywords` (tweet text), `handles` (known accounts), `langs`
- Adjust scoring and ambiguity rules: `detection.js`
- Adjust which feeds, tabs, and profile columns are recognized: `feed.js`
- After editing files, hit the reload icon on `chrome://extensions` and refresh x.com

### Development

From the repository root, run all four suites with Node.js LTS:

```sh
node tests/detection.test.js &&
node tests/account-location.test.js &&
node tests/feed.test.js &&
node --test tests/reply-list.test.js
```

Run the same suites manually in GitHub Actions under **Tests**.

## Limitations

- X's region labels are broader than countries; selecting a region intentionally
  suppresses every country or area assigned to that region
- Country filtering is intentionally limited to recommended Home feeds and never runs
  in Following, notifications, opened conversations, profiles, or search
- Any X display language works. Outside English, the Following tab is
  recognized as the second Home tab, and X Pro recognizes a translated Home
  column after x.com's Home feed has been opened once in that language
- Followed-account detection needs a logged-in X session and remains
  best-effort if X changes its private relationship fields
- "Account based in" is X's estimate for the account, not a verified
  nationality or current physical residence
- Profile-location fallback is user-written free text and may be empty or false
- Detection is deliberately conservative; uncertain posts remain visible
- X can change its private web API, so account lookup remains best-effort

## Support

Support the project: [star it on GitHub](https://github.com/apoorvdarshan/x-country-filter),
[report an issue](https://github.com/apoorvdarshan/x-country-filter/issues/new),
[follow @apoorvdarshan on X](https://x.com/apoorvdarshan), or
[vote on Product Hunt](https://www.producthunt.com/products/country-filter-for-x-2).

## License

[MIT](LICENSE)
