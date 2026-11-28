# Privacy Policy — Country Filter for X

**Last updated: November 29, 2026**

Country Filter for X ("the extension") is a browser extension that hides posts
in X/Twitter's recommended Home feeds on x.com, including X Pro at pro.x.com,
from countries or regions the user selects. Country filtering does not affect Following,
notifications, opened conversations and replies, profiles, or search results.

## Data collection

**The extension sends no data to the developer and uses no developer-controlled
server. It does not sell or share data with outside services.**

- If you enable the separate AI reply account filter, the extension downloads the public username list from [Blocked for AI Reply](https://blockedforaireply.com/) on activation and hourly. The source receives a normal web request (including your IP address), without cookies, viewed usernames, or post contents. The downloaded list is cached locally and matched against post authors across X.
- Choosing **Report to Blocked for AI Reply** opens that service with the selected public post URL in the link fragment and fills its form. The extension does not submit the form or supply your username. If you send it, the source receives the report under its own policies.
- Your settings (on/off states for the extension and account list, selected countries or regions, username
  exceptions, and followed-account protection preference) are stored using
  Chrome's built-in extension storage (`chrome.storage`), which stays in your
  browser and your Chrome profile sync — the developer has no access to it.
- The extension reads the signed-in X username from X's page or account-settings
  response so it can keep your own posts visible and prevent relationship-cache
  results from carrying across different signed-in accounts.
- To identify an account's country, the extension sends that public account
  handle directly to X's own API through your existing logged-in X session and
  reads X's public "Account based in" or profile-location response and whether
  your logged-in account follows that author. On an opened profile, it may also
  read the public location and Follow/Following state already displayed by X.
  The request and displayed data are not sent anywhere else.
- Account-country and followed-account results are cached in
  `chrome.storage.local` and scoped to the signed-in username. Confirmed
  account-country results are kept for up to 24 hours, profile-only results for
  6 hours, and empty lookup results for 10 minutes. Detection also reads post
  text and language already displayed on the page. All filtering, exception
  checks, and scoring happen locally in your browser.
- The extension has no analytics, no tracking, no ads, and makes no network
  requests to any developer-controlled server. It cannot read your browsing
  history and filters only on x.com, pro.x.com, and twitter.com. Its form helper runs on the list provider’s homepage for report links.
- To remain compatible when X rotates its private operation identifiers, the
  extension may read the URLs of resources already loaded by the current X tab
  and reuse observed `AboutAccountQuery` and `UserByScreenName` identifiers.
  These stay in memory and are not transmitted anywhere except back to X in
  the account-location and profile requests.
- So it can recognize the Home column on X Pro when X is shown in another
  language, the extension stores the translated Home timeline label that X
  displays (for example "Cronología: Tu cronología de inicio") in
  `chrome.storage.local`. It contains no account or browsing information.

## Contact

Questions: open an issue at
https://github.com/apoorvdarshan/x-country-filter/issues
or email ad13dtu@gmail.com.
