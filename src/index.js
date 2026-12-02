/**
 * @profullstack/marketing-widgets: drop-in widgets that sell our products on
 * every site we run, with each sale credited to the site that made it.
 *
 * Widgets:
 *   buy-a-day   the next free doors on holi.days holiday calendars
 *
 * In Node (static site builds, server-rendered pages):
 *
 *   import { buyADayHtml, scriptTag } from '@profullstack/marketing-widgets'
 *   const html = await buyADayHtml({ ref: 'mums.flower', keywords: ['mothers day'] })
 *
 * The HTML works without script; add scriptTag() (or the local copy, see
 * assetPath) and the browser refreshes it live.
 */
import { fileURLToPath } from 'node:url';
import { buyADayInner, cleanRef, DEFAULT_API, esc, fetchOffers, keywordList, WIDGET_CSS } from './core.js';

export { buyADayInner, cleanRef, DEFAULT_API, fetchOffers, keywordList, WIDGET_CSS };

export const VERSION = '0.1.0';

/** Every widget this package ships, for a picker or a CLI. */
export const WIDGETS = [
  { name: 'buy-a-day', tag: 'pf-buy-a-day', sells: 'holi.days calendar doors', api: DEFAULT_API },
];

/** The CDN script that defines every widget (pinned to this version by default). */
export const scriptTag = ({ version = VERSION } = {}) =>
  `<script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets@${esc(version)}/src/widgets.js"></script>`;

/** Paths of the browser files, to copy next to a static site instead of using the CDN. */
export const assetPath = {
  widgets: fileURLToPath(new URL('./widgets.js', import.meta.url)),
  core: fileURLToPath(new URL('./core.js', import.meta.url)),
};

const attrs = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join('');

/**
 * A complete <pf-buy-a-day> element: live offers baked in (so it shows with no
 * script and is readable by crawlers), plus its attributes so the browser
 * script refreshes it. With `offers` given, nothing is fetched.
 */
export async function buyADayHtml({ ref = '', keywords = [], limit = 3, heading, api = DEFAULT_API, offers = null, fetchImpl, styles = true } = {}) {
  const kw = keywordList(keywords);
  const list = offers ?? (await fetchOffers({ api, ref, keywords: kw, limit, fetchImpl }));
  const inner = buyADayInner(list, { heading, api, ref });
  const el = `<pf-buy-a-day${attrs({ ref: cleanRef(ref), keywords: kw.join(','), limit, heading, api: api === DEFAULT_API ? '' : api })}>${inner}</pf-buy-a-day>`;
  return styles && inner ? `<style id="pf-mw-css">${WIDGET_CSS}</style>${el}` : el;
}

/** The two-line embed for any page. */
export function embedSnippet({ ref = '', keywords = [], limit = 3 } = {}) {
  const kw = keywordList(keywords);
  return `${scriptTag()}\n<pf-buy-a-day${attrs({ ref: cleanRef(ref), keywords: kw.join(','), limit: limit === 3 ? '' : limit })}></pf-buy-a-day>`;
}
