# @profullstack/marketing-widgets

Drop-in widgets that sell our products on every site we run, each sale credited to the
site that made it.

| widget | element | sells |
| --- | --- | --- |
| buy-a-day | `<pf-buy-a-day>` | a door (a day) on a [holi.days](https://holi.days.pit.world/calendars) holiday calendar |

## Any page: two lines

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
<pf-buy-a-day keywords="halloween,gifts"></pf-buy-a-day>
```

It lists the next free doors (calendars matching `keywords` first) and links each to its
booking page with `?ref=<this site>`. holi.days keeps that ref for 30 days and stores it on the
booking and the CoinPay payment, so every sale shows which site sold it.

Attributes: `ref` (default: the page's host), `keywords`, `limit` (3), `heading`, `api`.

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

## CLI

```sh
npx @profullstack/marketing-widgets list
npx @profullstack/marketing-widgets snippet --ref yoursite.com --keywords halloween
npx @profullstack/marketing-widgets offers --ref yoursite.com
npx @profullstack/marketing-widgets html --ref yoursite.com
```

Used by `@profullstack/waitlist` (plugin `buyaday`, on by default) on every pit.world waitlist site.

MIT, Profullstack.
