/**
 * @profullstack/marketing-widgets: drop-in widgets that sell our products on
 * every site we run, with each sale credited to the site that made it.
 *
 * Widgets:
 *   buy-a-day             the next free doors on holi.days holiday calendars
 *   referral-leaderboard  a waitlist's top referrers (handles or masked emails)
 *   referral-share        a new signup's standing, referral link and share links
 *   builds                community builds of a waitlist name: previews, votes, start a build
 *
 * In Node (static site builds, server-rendered pages):
 *
 *   import { buyADayHtml, referralLeaderboardHtml, scriptTag } from '@profullstack/marketing-widgets'
 *   const html = await buyADayHtml({ ref: 'mums.flower', keywords: ['mothers day'] })
 *   const board = await referralLeaderboardHtml({ dn: 'comp.lang' })
 *
 * The HTML works without script; add scriptTag() (or the local copy, see
 * assetPath) and the browser refreshes it live.
 */
import { fileURLToPath } from 'node:url';
import {
  BUILDS_API,
  BUILDS_CSS,
  buildCommands,
  buildsAuthUrl,
  buildsInner,
  buildsListInner,
  buildsStartInner,
  C0MPUTE_INSTALL,
  cleanMember,
  cleanSiteId,
  fetchBuilds,
  listFromHost,
  readMemberFragment,
  reportBuild,
  siteNameFor,
  startBuild,
  verifyBuild,
  voteBuild,
  buyADayInner,
  captureRef,
  cleanCode,
  cleanPct,
  cleanRef,
  composeRef,
  DEFAULT_API,
  esc,
  fetchLeaderboard,
  fetchOffers,
  keywordList,
  leaderboardInner,
  maskEmail,
  readRef,
  REF_COOKIE,
  REFERRAL_CSS,
  REFERRALS_API,
  referralShareInner,
  referralTermsText,
  safeName,
  shareLinks,
  WIDGET_CSS,
} from './core.js';

export {
  BUILDS_API,
  BUILDS_CSS,
  buildCommands,
  buildsAuthUrl,
  buildsInner,
  buildsListInner,
  buildsStartInner,
  C0MPUTE_INSTALL,
  cleanMember,
  cleanSiteId,
  fetchBuilds,
  listFromHost,
  readMemberFragment,
  reportBuild,
  siteNameFor,
  startBuild,
  verifyBuild,
  voteBuild,
  buyADayInner,
  captureRef,
  cleanCode,
  cleanPct,
  cleanRef,
  composeRef,
  DEFAULT_API,
  fetchLeaderboard,
  fetchOffers,
  keywordList,
  leaderboardInner,
  maskEmail,
  readRef,
  REF_COOKIE,
  REFERRAL_CSS,
  REFERRALS_API,
  referralShareInner,
  referralTermsText,
  safeName,
  shareLinks,
  WIDGET_CSS,
};

export const VERSION = '0.4.0';

/** Every widget this package ships, for a picker or a CLI. */
export const WIDGETS = [
  { name: 'buy-a-day', tag: 'pf-buy-a-day', sells: 'holi.days calendar doors', api: DEFAULT_API },
  { name: 'referral-leaderboard', tag: 'pf-referral-leaderboard', sells: 'waitlist referrals: top referrers board', api: REFERRALS_API },
  { name: 'referral-share', tag: 'pf-referral-share', sells: 'waitlist referrals: your link and share buttons', api: REFERRALS_API },
  { name: 'builds', tag: 'pf-builds', sells: 'community builds of a waitlist name: previews, votes, start a build', api: BUILDS_API },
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
    .filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`))
    .join('');

/**
 * A complete <pf-buy-a-day> element: live offers baked in (so it shows with no
 * script and is readable by crawlers), plus its attributes so the browser
 * script refreshes it. With `offers` given, nothing is fetched. `referrerCookie`
 * makes the browser credit the waitlist referrer who sent the visitor as well.
 * `discountPct` / `commissionPct` (whole numbers) state the paid referral terms
 * in the offer; leave them out and nothing about money is rendered.
 */
export async function buyADayHtml({ ref = '', keywords = [], limit = 3, heading, api = DEFAULT_API, offers = null, fetchImpl, styles = true, referrerCookie = false, commissionPct, discountPct } = {}) {
  const kw = keywordList(keywords);
  const list = offers ?? (await fetchOffers({ api, ref, keywords: kw, limit, fetchImpl }));
  const terms = { commissionPct: cleanPct(commissionPct), discountPct: cleanPct(discountPct) };
  const inner = buyADayInner(list, { heading, api, ref, ...terms });
  const el = `<pf-buy-a-day${attrs({ ref: cleanRef(ref), keywords: kw.join(','), limit, heading, api: api === DEFAULT_API ? '' : api, 'referrer-cookie': Boolean(referrerCookie), 'commission-pct': terms.commissionPct || '', 'discount-pct': terms.discountPct || '' })}>${inner}</pf-buy-a-day>`;
  return styles && inner ? `<style id="pf-mw-css">${WIDGET_CSS}</style>${el}` : el;
}

/**
 * A complete <pf-referral-leaderboard>: the top referrers baked in (works with
 * no script), refreshed live by the browser script. With `entries` given,
 * nothing is fetched. Names are handles or masked emails, never full addresses.
 */
export async function referralLeaderboardHtml({ dn, api = REFERRALS_API, limit = 10, heading, entries = null, fetchImpl, styles = true } = {}) {
  if (!dn) throw new Error('referralLeaderboardHtml needs dn (the waitlist name)');
  const list = entries ?? (await fetchLeaderboard({ api, dn, limit, fetchImpl }));
  const inner = leaderboardInner(list, heading ? { heading } : undefined);
  const el = `<pf-referral-leaderboard${attrs({ dn, limit: limit === 10 ? '' : limit, heading, api: api === REFERRALS_API ? '' : api })}>${inner}</pf-referral-leaderboard>`;
  return styles ? `<style id="pf-mw-ref-css">${REFERRAL_CSS}</style>${el}` : el;
}

/**
 * A <pf-referral-share>: empty and hidden until the waitlist form reports a
 * signup, then it shows the new member's link and share buttons. Pass
 * `referral` ({link, position, total, referrals}) to render it filled.
 * `commissionPct` / `discountPct` (whole numbers) make the panel state the paid
 * referral terms; leave them out and nothing about money is rendered.
 */
export function referralShareHtml({ referral = null, bump, text, commissionPct, discountPct } = {}) {
  const r = referral ? { ...referral, ...(bump !== undefined ? { bump } : {}) } : null;
  const terms = { commissionPct: cleanPct(commissionPct), discountPct: cleanPct(discountPct) };
  return `<pf-referral-share${attrs({ bump, text, 'commission-pct': terms.commissionPct || '', 'discount-pct': terms.discountPct || '' })}>${r ? referralShareInner(r, { ...(text ? { text } : {}), ...terms }) : ''}</pf-referral-share>`;
}

/**
 * A complete <pf-builds>: the current community builds of a waitlist name baked
 * in (works with no script, readable by crawlers), refreshed live by the
 * browser script, which also runs voting and the "Start a build" flow. With
 * `builds` given, nothing is fetched. Previews are plain links that open the
 * contributor's own c0mpute site in a new tab; nothing is framed.
 */
export async function buildsHtml({ dn, api = BUILDS_API, builds = null, fetchImpl, styles = true } = {}) {
  if (!dn) throw new Error('buildsHtml needs dn (the waitlist name)');
  const list = builds ?? (await fetchBuilds({ api, dn, fetchImpl })).builds;
  const el = `<pf-builds${attrs({ dn, api: api === BUILDS_API ? '' : api })}>${buildsInner(list, { dn })}</pf-builds>`;
  return styles ? `<style id="pf-mw-builds-css">${BUILDS_CSS}</style>${el}` : el;
}

/** The two-line embed for any page. `widget` picks which (default buy-a-day). */
export function embedSnippet({ widget = 'buy-a-day', ref = '', keywords = [], limit, dn = '' } = {}) {
  if (widget === 'referral-leaderboard') return `${scriptTag()}\n<pf-referral-leaderboard${attrs({ dn, limit: limit && limit !== 10 ? limit : '' })}></pf-referral-leaderboard>`;
  if (widget === 'referral-share') return `${scriptTag()}\n<pf-referral-share></pf-referral-share>`;
  if (widget === 'builds') return `${scriptTag()}\n<pf-builds${attrs({ dn })}></pf-builds>`;
  const kw = keywordList(keywords);
  return `${scriptTag()}\n<pf-buy-a-day${attrs({ ref: cleanRef(ref), keywords: kw.join(','), limit: !limit || limit === 3 ? '' : limit })}></pf-buy-a-day>`;
}
