/**
 * Shared by the browser widgets and the Node helpers: data feeds and markup.
 * No DOM and no Node APIs, so a page baked at build time and a page upgraded
 * in the browser render the same HTML.
 */
export const DEFAULT_API = 'https://holi.days.pit.world';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** The site to credit for a sale: a bare host, from a URL or a host. */
export function cleanRef(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9.-]/g, '')
    .slice(0, 120);
}

const shortDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Keywords as a clean list, from an array or a comma-separated string. */
export function keywordList(keywords) {
  const raw = Array.isArray(keywords) ? keywords : String(keywords ?? '').split(',');
  return raw.map((k) => String(k).trim()).filter(Boolean).slice(0, 20);
}

/**
 * The next free doors to sell, from holi.days GET /api/v1/offers. Returns []
 * on any failure: a widget never breaks the page it sits on.
 */
export async function fetchOffers({ api = DEFAULT_API, ref = '', keywords = [], limit = 3, fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const qs = new URLSearchParams({ limit: String(limit) });
  const kw = keywordList(keywords);
  if (kw.length) qs.set('keywords', kw.join(','));
  const r = cleanRef(ref);
  if (r) qs.set('ref', r);
  try {
    const res = await fetchImpl(`${String(api).replace(/\/$/, '')}/api/v1/offers?${qs}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const body = await res.json();
    return Array.isArray(body.offers) ? body.offers : [];
  } catch {
    return [];
  }
}

/**
 * A referral programme percentage as given in an attribute or option: a whole
 * number from 1 to 100, else 0. 0 means "say nothing about money".
 */
export function cleanPct(v) {
  if (v === null || v === undefined || String(v).trim() === '') return 0;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 0;
}

/**
 * The paid referral terms in words, from the percentages the page was given
 * (holi.days GET /api/v1/referral-terms has the real ones). '' when neither is
 * set, so a page that passes no numbers says nothing about money.
 *   share  for the person holding a referral link
 *   offer  for a visitor looking at doors to buy
 */
export function referralTermsText({ commissionPct, discountPct } = {}, audience = 'share') {
  const c = cleanPct(commissionPct);
  const d = cleanPct(discountPct);
  if (audience === 'offer') return [d ? `${d}% off a paid door with a referral link.` : '', c ? `Referrers earn ${c}% of what the buyer pays.` : ''].filter(Boolean).join(' ');
  return [c ? `Earn ${c}% of what people you refer pay.` : '', d ? (c ? `They get ${d}% off.` : `People you refer get ${d}% off.`) : ''].filter(Boolean).join(' ');
}

const termsLine = (terms, audience) => {
  const t = referralTermsText(terms, audience);
  return t ? `<p class="pf-mw-terms">${esc(t)}</p>` : '';
};

/**
 * The buy-a-day widget's inner HTML for a list of offers ('' when there are none).
 * With `discountPct` / `commissionPct` it adds one line stating the referral terms.
 */
export function buyADayInner(offers, { heading = 'Put your product behind a door', api = DEFAULT_API, ref = '', commissionPct, discountPct } = {}) {
  if (!offers?.length) return '';
  const r = cleanRef(ref);
  const all = `${String(api).replace(/\/$/, '')}/book${r ? `?ref=${encodeURIComponent(r)}` : ''}`;
  const items = offers
    .map(
      (o) =>
        `<li class="pf-mw-offer"><a class="pf-mw-link" href="${esc(o.bookUrl)}" rel="sponsored noopener">` +
        `<span class="pf-mw-emoji" aria-hidden="true">${esc(o.emoji)}</span>` +
        `<span class="pf-mw-what"><strong>${esc(o.name)}</strong> <span class="pf-mw-when">door ${esc(o.door)} · ${esc(shortDate(o.date))}</span></span>` +
        `<span class="pf-mw-price">$${esc(o.price)}</span></a></li>`,
    )
    .join('');
  return (
    `<p class="pf-mw-heading"><strong>${esc(heading)}</strong></p>` +
    `<p class="pf-mw-sub">Buy a day on a holiday calendar: your product opens behind that door for every visitor and subscriber.</p>` +
    termsLine({ commissionPct, discountPct }, 'offer') +
    `<ul class="pf-mw-list" role="list">${items}</ul>` +
    `<p class="pf-mw-more"><a href="${esc(all)}" rel="noopener">See every calendar on holi.days</a></p>`
  );
}

/** Minimal styles. They inherit the host page's font and color (currentColor, em), so any look fits. */
export const WIDGET_CSS = [
  'pf-buy-a-day{display:block;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:.8em;padding:1em 1.1em;margin:1.5em 0;max-width:42em}',
  'pf-buy-a-day:empty{display:none}',
  'pf-buy-a-day .pf-mw-heading{margin:0 0 .2em}',
  'pf-buy-a-day .pf-mw-sub{margin:0 0 .7em;opacity:.75;font-size:.92em}',
  'pf-buy-a-day .pf-mw-terms{margin:0 0 .7em;font-size:.92em}',
  'pf-buy-a-day .pf-mw-list{list-style:none;margin:0;padding:0;display:grid;gap:.4em}',
  'pf-buy-a-day .pf-mw-link{display:flex;align-items:center;gap:.6em;padding:.5em .6em;border-radius:.6em;text-decoration:none;color:inherit;border:1px solid color-mix(in srgb,currentColor 12%,transparent)}',
  'pf-buy-a-day .pf-mw-link:hover,pf-buy-a-day .pf-mw-link:focus-visible{border-color:currentColor}',
  'pf-buy-a-day .pf-mw-emoji{font-size:1.4em;line-height:1}',
  'pf-buy-a-day .pf-mw-what{flex:1;min-width:0}',
  'pf-buy-a-day .pf-mw-when{opacity:.7;font-size:.88em;white-space:nowrap}',
  'pf-buy-a-day .pf-mw-price{font-weight:700}',
  'pf-buy-a-day .pf-mw-more{margin:.7em 0 0;font-size:.9em}',
].join('\n');

// --- referrals: waitlist referral links, share panel and leaderboard ---------------

/** Where waitlist referrals live (moshcoding.com, the house waitlist API). */
export const REFERRALS_API = 'https://moshcoding.com';
/** The first-party cookie that remembers who referred this visitor (first touch, 30 days). */
export const REF_COOKIE = 'wl_ref';
export const REF_DAYS = 30;

/** A referral code as linked or typed: 6-16 lowercase letters/digits, else ''. */
export function cleanCode(s) {
  const v = String(s ?? '').trim().toLowerCase();
  return /^[a-z0-9]{6,16}$/.test(v) ? v : '';
}

/**
 * The ref to hand holi.days for a sale on this page: the site, prefixed with the
 * referrer's code when there is one ("k3m9x2pq.comp.lang.pit.world"), so a door
 * booked from a referred visit credits both the site and the person.
 */
export function composeRef(site, code) {
  const s = cleanRef(site);
  const c = cleanCode(code);
  return c && s ? `${c}.${s}` : s;
}

/** The referral code from a URL (?ref=) or else a cookie string, '' when neither has one. */
export function readRef({ href = '', cookie = '' } = {}) {
  try {
    const fromUrl = cleanCode(new URL(href).searchParams.get('ref'));
    if (fromUrl) return fromUrl;
  } catch { /* no URL */ }
  const m = String(cookie).match(new RegExp(`(?:^|;\\s*)${REF_COOKIE}=([^;]+)`));
  return m ? cleanCode(decodeURIComponent(m[1])) : '';
}

/**
 * First touch: a visitor arriving with ?ref=<code> gets a 30-day first-party
 * cookie, unless an earlier referrer already set one. Returns the code in force.
 */
export function captureRef(doc = globalThis.document, href = globalThis.location?.href) {
  if (!doc) return '';
  const existing = readRef({ cookie: doc.cookie });
  if (existing) return existing;
  const code = readRef({ href });
  if (code) doc.cookie = `${REF_COOKIE}=${code}; Max-Age=${REF_DAYS * 86400}; Path=/; SameSite=Lax${String(href).startsWith('https:') ? '; Secure' : ''}`;
  return code;
}

/** "anthony@profullstack.com" -> "a***@p***.com". */
export function maskEmail(email) {
  const e = String(email ?? '').trim().toLowerCase();
  const at = e.lastIndexOf('@');
  if (at < 1) return '***';
  const labels = e.slice(at + 1).split('.');
  const tld = labels.length > 1 ? `.${labels[labels.length - 1]}` : '';
  return `${e[0]}***@${(labels[0] || '')[0] || ''}***${tld}`;
}

/** A leaderboard name as given, but never a full email address. */
export const safeName = (n) => {
  const s = String(n ?? '');
  return s.includes('@') && !s.includes('***') ? maskEmail(s) : s;
};

/** Plain share links (X, Bluesky, LinkedIn, email): no scripts, nothing loads until clicked. */
export function shareLinks(link, text) {
  const t = encodeURIComponent(text);
  const u = encodeURIComponent(link);
  return [
    { name: 'X', href: `https://x.com/intent/post?text=${t}&url=${u}` },
    { name: 'Bluesky', href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${link}`)}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: 'Email', href: `mailto:?subject=${t}&body=${encodeURIComponent(`${text}\n\n${link}`)}` },
  ];
}

/** Top referrers for one list from GET {api}/api/waitlist/referrals/leaderboard. [] on any failure. */
export async function fetchLeaderboard({ api = REFERRALS_API, dn, limit = 10, fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  if (!dn) return [];
  const qs = new URLSearchParams({ dn: String(dn), limit: String(limit) });
  try {
    const res = await fetchImpl(`${String(api).replace(/\/$/, '')}/api/waitlist/referrals/leaderboard?${qs}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const body = await res.json();
    return Array.isArray(body.entries) ? body.entries.slice(0, limit) : [];
  } catch {
    return [];
  }
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The leaderboard's inner HTML. An empty board says so, so the first referrer has a target. */
export function leaderboardInner(entries, { heading = 'Top referrers', empty = 'No referrals yet. Join, share your link, and you could top this board.' } = {}) {
  const rows = (entries || [])
    .map((e, i) => `<li class="pf-mw-row"><span class="pf-mw-rank">#${esc(e.rank ?? i + 1)}</span> <span class="pf-mw-name">${esc(safeName(e.name))}</span> <span class="pf-mw-count">${esc(plural(Number(e.referrals) || 0, 'referral', 'referrals'))}</span></li>`)
    .join('');
  return (
    `<p class="pf-mw-heading"><strong>${esc(heading)}</strong></p>` +
    (rows ? `<ol class="pf-mw-board" role="list">${rows}</ol>` : `<p class="pf-mw-sub">${esc(empty)}</p>`)
  );
}

/**
 * The share panel after a signup: standing, the link with a copy button, plain
 * share links. `r` is the waitlist API's `referral` ({code, link, position, total,
 * referrals, bump}). '' without a link. With `commissionPct` / `discountPct` it
 * adds one line stating the paid referral terms; without them, nothing about money.
 */
export function referralShareInner(r, { text = 'I just joined this waitlist. Join with my link:', commissionPct, discountPct } = {}) {
  if (!r || !r.link) return '';
  const n = Number(r.referrals) || 0;
  const standing = r.position ? `You are #${esc(r.position)}${r.total ? ` of ${esc(r.total)}` : ''}, ${plural(n, 'person', 'people')} referred.` : '';
  const bump = Number(r.bump ?? 3);
  return (
    (standing ? `<p class="pf-mw-heading"><strong>${standing}</strong></p>` : '') +
    `<p class="pf-mw-sub">Share your link. ${bump > 0 ? `Each friend who joins and confirms moves you up ${plural(bump, 'place', 'places')}.` : 'Friends who join and confirm put you on the leaderboard.'}</p>` +
    termsLine({ commissionPct, discountPct }, 'share') +
    `<p class="pf-mw-copy"><input class="pf-mw-input" readonly value="${esc(r.link)}" aria-label="Your referral link"> <button type="button" class="pf-mw-btn" data-copy="${esc(r.link)}">Copy</button></p>` +
    `<ul class="pf-mw-share" role="list">${shareLinks(r.link, text).map((s) => `<li><a href="${esc(s.href)}" rel="noopener" target="_blank">${esc(s.name)}</a></li>`).join('')}</ul>`
  );
}

/** Styles for the referral widgets: same approach as buy-a-day, inheriting the page's look. */
export const REFERRAL_CSS = [
  'pf-referral-leaderboard,pf-referral-share{display:block;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:.8em;padding:1em 1.1em;margin:1.5em 0;max-width:42em}',
  'pf-referral-share:empty{display:none}',
  'pf-referral-leaderboard .pf-mw-heading,pf-referral-share .pf-mw-heading{margin:0 0 .2em}',
  'pf-referral-leaderboard .pf-mw-sub,pf-referral-share .pf-mw-sub{margin:0 0 .7em;opacity:.75;font-size:.92em}',
  'pf-referral-share .pf-mw-terms{margin:0 0 .7em;font-size:.92em}',
  'pf-referral-leaderboard .pf-mw-board{list-style:none;margin:0;padding:0;display:grid;gap:.3em}',
  'pf-referral-leaderboard .pf-mw-row{display:flex;gap:.6em;align-items:baseline}',
  'pf-referral-leaderboard .pf-mw-rank{opacity:.7;min-width:2.5em}',
  'pf-referral-leaderboard .pf-mw-name{flex:1;min-width:0;overflow-wrap:anywhere}',
  'pf-referral-leaderboard .pf-mw-count{font-weight:700;white-space:nowrap}',
  'pf-referral-share .pf-mw-copy{display:flex;gap:.5em;margin:0 0 .6em}',
  'pf-referral-share .pf-mw-input{flex:1;min-width:0;font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:.5em;padding:.4em .6em}',
  'pf-referral-share .pf-mw-share{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.5em}',
  'pf-referral-share .pf-mw-share a{display:inline-block;padding:.3em .7em;border-radius:.5em;border:1px solid color-mix(in srgb,currentColor 25%,transparent);color:inherit;text-decoration:none}',
].join('\n');
