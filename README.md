# @profullstack/marketing-widgets

Drop-in widgets that sell our products on every site we run, each sale credited to the
site that made it.

| widget | element | sells |
| --- | --- | --- |
| buy-a-day | `<pf-buy-a-day>` | a door (a day) on a [holi.days](https://holi.days.pit.world/calendars) holiday calendar |
| referral-leaderboard | `<pf-referral-leaderboard>` | a waitlist's top referrers (handles or masked emails) |
| referral-share | `<pf-referral-share>` | a new signup's place, referral link and share links |
| builds | `<pf-builds>` | community builds of a waitlist name: previews, votes, start a build |

## Any page: two lines

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
<pf-buy-a-day keywords="halloween,gifts"></pf-buy-a-day>
```

It lists the next free doors (calendars matching `keywords` first) and links each to its
booking page with `?ref=<this site>`. holi.days keeps that ref for 30 days and stores it on the
booking and the CoinPay payment, so every sale shows which site sold it.

Attributes: `ref` (default: the page's host), `keywords`, `limit` (3), `heading`, `api`,
`referrer-cookie`, `discount-pct`, `commission-pct`.

## Static and server-rendered sites

Bake the offers into the HTML at build time: it shows without script and crawlers read it.
With the script on the page, the browser swaps in live offers so taken doors drop off.

```js
import { buyADayHtml, scriptTag } from '@profullstack/marketing-widgets'

const widget = await buyADayHtml({ ref: 'mums.flower', keywords: ['mother'] })
const page = `...${widget}...${scriptTag()}`
```

`fetchOffers()`, `buyADayInner()`, `embedSnippet()` and `WIDGET_CSS` are exported too;
`assetPath.widgets` / `assetPath.core` are the browser files to copy next to a static site.
The styles inherit the page's font and colors, so the widget takes on any look.

## Referrals: leaderboard and share panel

For waitlists on the house waitlist API (moshcoding.com, used by `@profullstack/waitlist`).
Every signup gets a link like `https://<site>/?ref=<code>`; a friend who joins through it
and confirms their email moves the referrer up the list.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
<pf-referral-share bump="3"></pf-referral-share>
<pf-referral-leaderboard dn="comp.lang" limit="10"></pf-referral-leaderboard>
```

- `<pf-referral-leaderboard dn api limit heading>` reads
  `GET https://moshcoding.com/api/waitlist/referrals/leaderboard?dn=<list>&limit=10`
  (`{dn, updatedAt, entries: [{rank, name, handle, referrals}]}`). Names are a handle the
  person chose or a masked email (`a***@d***.com`); the widget masks anything that still
  looks like an address.
- `<pf-referral-share>` stays hidden until the waitlist form fires `waitlist:joined` with
  the API's `referral` (`{code, link, position, total, referrals, bump}`), then shows
  "You are #X of Y, N people referred.", the link with a copy button and plain share links
  (X, Bluesky, LinkedIn, email: no tracking scripts). It also records `?ref=<code>` in a
  30-day first-party, first-touch cookie `wl_ref`.
- `<pf-buy-a-day referrer-cookie>` credits a door sold to a referred visitor to both the
  site and the referrer: its holi.days `ref` becomes `<code>.<site>`.

### Stating the paid referral terms

holi.days pays a commission on paid doors bought through a personal referral link and gives the
buyer a discount (its `GET /api/v1/referral-terms` has the numbers in force). The widgets state
those terms only when you give them the numbers:

```html
<pf-referral-share bump="3" commission-pct="20" discount-pct="10"></pf-referral-share>
<pf-buy-a-day referrer-cookie discount-pct="10"></pf-buy-a-day>
```

- Share panel: "Earn 20% of what people you refer pay. They get 10% off."
- Offer: "10% off a paid door with a referral link." With `commission-pct` as well: "Referrers
  earn 20% of what the buyer pays."

The numbers always come from the attributes (or the `commissionPct` / `discountPct` options of
`referralShareHtml`, `referralShareInner`, `buyADayHtml` and `buyADayInner`). A value that is
not a whole number from 1 to 100 counts as absent. With neither given, nothing about money is
rendered, so a page that does not pass them looks as it did before 0.3.0.

Server-rendered (works with no script):

```js
import { referralLeaderboardHtml, referralShareHtml } from '@profullstack/marketing-widgets'

const board = await referralLeaderboardHtml({ dn: 'comp.lang', limit: 10 })
const share = referralShareHtml({ bump: 3 }) // empty until a signup
const paid = referralShareHtml({ bump: 3, commissionPct: 20, discountPct: 10 }) // states the terms
```

Also exported: `fetchLeaderboard`, `leaderboardInner`, `referralShareInner`, `shareLinks`,
`maskEmail`, `captureRef`, `readRef`, `composeRef`, `cleanPct`, `referralTermsText`,
`REFERRAL_CSS`. Nothing here records commissions or payouts: the widgets state the terms, and
holi.days keeps the ledger and applies the discount.

## Community builds (0.4)

For waitlists on the house waitlist API (moshcoding.com). Anyone may build the site behind a
waitlist name: they publish a static site on c0mpute under their own account, submit it, and
confirmed waitlist members vote. The owner approves builds and picks the winner.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
<pf-builds dn="comp.lang"></pf-builds>
```

- `<pf-builds dn api>` reads `GET https://moshcoding.com/api/builds?dn=<list>`
  (`{builds: [{id, title, author, summary, previewUrl, votes, verifiedSeq, changed, winner}]}`).
  `dn` defaults to the page's host without `.pit.world`.
- Each card has the title, author, summary, vote count, a Preview link, a Vote button and a
  Report button. The Preview link opens the contributor's own site at
  `https://gateway.c0mpute.com/s/<site_id>/` in a new tab with
  `rel="noopener noreferrer nofollow ugc"` and is labelled as a community preview that is not
  our site. Nothing is framed and nothing of a build loads on the page. A preview URL that is
  not a c0mpute gateway site is not linked.
- Voting needs a confirmed waitlist member. The "email confirmed" page and the signed status
  page (both reached from the confirmation email) link back to the site with
  `#pf-member=<credential>`. The widget keeps it in `localStorage` (`pf-builds-member:<dn>`),
  takes it out of the address bar, and sends it as `Authorization: Bearer` when voting. One
  vote per member per list; voting for another build moves it, clicking "Voted" takes it back.
- "Start a build": sign in (a popup on the API host posts a builds token to this page; the
  widget accepts it only from the API's origin and only for this list), give a title, then the
  widget shows your claim and the exact commands, takes the site id c0mpute printed, verifies
  it and says "waiting for approval".

```sh
mkdir -p site/.well-known && echo "<your claim>" > site/.well-known/pit-build.txt
c0mpute hosting publish ./site --name comp-lang
```

Server-rendered (works with no script, refreshed live when the script is on the page):

```js
import { buildsHtml } from '@profullstack/marketing-widgets'

const builds = await buildsHtml({ dn: 'comp.lang' })
```

Also exported: `fetchBuilds`, `buildsInner`, `buildsListInner`, `buildsStartInner`,
`buildCommands`, `siteNameFor`, `startBuild`, `verifyBuild`, `voteBuild`, `reportBuild`,
`cleanSiteId`, `cleanMember`, `readMemberFragment`, `buildsAuthUrl`, `C0MPUTE_INSTALL`,
`BUILDS_API`, `BUILDS_CSS`.

## CLI

```sh
npx @profullstack/marketing-widgets list
npx @profullstack/marketing-widgets snippet --ref yoursite.com --keywords halloween
npx @profullstack/marketing-widgets snippet --widget referral-leaderboard --dn comp.lang
npx @profullstack/marketing-widgets offers --ref yoursite.com
npx @profullstack/marketing-widgets html --ref yoursite.com
npx @profullstack/marketing-widgets leaderboard --dn comp.lang [--json|--html]
npx @profullstack/marketing-widgets builds --dn comp.lang [--json|--html]
```

Used by `@profullstack/waitlist` (plugins `buyaday`, `affiliate` and `builds`, on by default) on every
pit.world waitlist site.

MIT, Profullstack.
