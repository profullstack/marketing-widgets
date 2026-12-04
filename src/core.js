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

// --- builds: community builds of a waitlist name, votes and the start flow -----------

/** Where the builds registry lives (moshcoding.com, the house waitlist API). */
export const BUILDS_API = 'https://moshcoding.com';
/** The c0mpute install line, from https://c0mpute.com/llms.txt. */
export const C0MPUTE_INSTALL = 'curl -fsSL https://c0mpute.com/install.sh | sh';
/** The fragment a confirmed member arrives with from their confirmation email's link back. */
export const MEMBER_FRAGMENT = 'pf-member';

const PREVIEW_URL = /^https:\/\/gateway\.c0mpute\.com\/s\/[0-9a-f]{20}\/$/;
const SITE_ID = /^[0-9a-f]{20}$/;
const BUILD_ID = /^[0-9a-f]{16}$/;

/** A c0mpute site id as typed or pasted (the id itself or its gateway URL), else ''. */
export function cleanSiteId(s) {
  const v = String(s ?? '').trim().toLowerCase();
  const m = /^(?:https:\/\/gateway\.c0mpute\.com\/s\/)?([0-9a-f]{20})\/?$/.exec(v);
  return m ? m[1] : '';
}

/** A member credential (`<code>.<signature>`) as stored or linked, else ''. */
export function cleanMember(s) {
  const v = String(s ?? '').trim();
  return /^[a-z0-9]{6,16}\.[A-Za-z0-9_-]{22}$/.test(v) ? v : '';
}

/** The member credential in a URL fragment (`#pf-member=<credential>`), else ''. */
export function readMemberFragment(hash) {
  const m = new RegExp(`(?:^#?|&)${MEMBER_FRAGMENT}=([^&]+)`).exec(String(hash ?? ''));
  if (!m) return '';
  try { return cleanMember(decodeURIComponent(m[1])); } catch { return ''; }
}

/** The list a page is for when no `dn` is given: its host without the pit.world relay suffix. */
export const listFromHost = (host) => String(host ?? '').toLowerCase().replace(/\.pit\.world$/, '');

/** A c0mpute site name for a list: "comp.lang" -> "comp-lang" (1-63 of a-z, 0-9 and -). */
export const siteNameFor = (dn) => String(dn ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 63) || 'my-build';

/** The exact commands that publish a build, with the claim (or a placeholder) filled in. */
export function buildCommands({ dn, claim = '' } = {}) {
  return [
    `mkdir -p site/.well-known && echo "${claim || '<your claim>'}" > site/.well-known/pit-build.txt`,
    `c0mpute hosting publish ./site --name ${siteNameFor(dn)}`,
  ].join('\n');
}

const builds = (api) => `${String(api || BUILDS_API).replace(/\/$/, '')}/api/builds`;

async function call(url, { method = 'GET', bearer = '', body, fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
  try {
    const res = await fetchImpl(url, {
      method,
      headers: { accept: 'application/json', ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
    let data = {};
    try { data = await res.json(); } catch { /* not JSON */ }
    return { ...data, ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0, error: 'Could not reach the builds service. Try again.' };
  }
}

/**
 * The public list for one name from GET {api}/api/builds?dn=. With a builds
 * `token` the answer also has `mine` (your own build and its claim).
 * Returns { builds: [], mine, failed } and never throws.
 */
export async function fetchBuilds({ api = BUILDS_API, dn, token = '', fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  if (!dn) return { builds: [], mine: null, failed: true };
  const r = await call(`${builds(api)}?dn=${encodeURIComponent(dn)}`, { bearer: token, fetchImpl, timeoutMs });
  if (!r.ok || !Array.isArray(r.builds)) return { builds: [], mine: null, failed: true, status: r.status };
  return { builds: r.builds.filter((b) => b && BUILD_ID.test(String(b.id))), mine: r.mine ?? null, failed: false };
}

/** Start (or update) your build: POST {api}/api/builds. Answers { ok, status, build?, error? }. */
export const startBuild = ({ api, dn, token, title, summary = '', author = '', fetchImpl } = {}) =>
  call(builds(api), { method: 'POST', bearer: token, body: { dn, title, summary, ...(author ? { author } : {}) }, fetchImpl });

/** Verify your published site: POST {api}/api/builds/<id>/verify { site_id }. */
export function verifyBuild({ api, id, token, siteId, fetchImpl } = {}) {
  const site = cleanSiteId(siteId);
  if (!BUILD_ID.test(String(id)) || !site) return Promise.resolve({ ok: false, status: 400, error: 'Enter the site id c0mpute printed: 20 characters, 0-9 and a-f.' });
  return call(`${builds(api)}/${id}/verify`, { method: 'POST', bearer: token, body: { site_id: site }, fetchImpl });
}

/** Vote for a build (or take the vote back with `remove`) as a confirmed member. */
export function voteBuild({ api, id, member, remove = false, fetchImpl } = {}) {
  const cred = cleanMember(member);
  if (!BUILD_ID.test(String(id))) return Promise.resolve({ ok: false, status: 400, error: 'No such build.' });
  if (!cred) return Promise.resolve({ ok: false, status: 401, error: NOT_A_MEMBER });
  return call(`${builds(api)}/${id}/vote`, { method: remove ? 'DELETE' : 'POST', bearer: cred, fetchImpl });
}

/** Report a build: POST {api}/api/builds/<id>/report { reason }. */
export function reportBuild({ api, id, reason, fetchImpl } = {}) {
  const why = String(reason ?? '').trim().slice(0, 500);
  if (!BUILD_ID.test(String(id)) || why.length < 3) return Promise.resolve({ ok: false, status: 400, error: 'Say what is wrong in a few words.' });
  return call(`${builds(api)}/${id}/report`, { method: 'POST', body: { reason: why }, fetchImpl });
}

/** What a visitor without a member credential is told when they try to vote. */
export const NOT_A_MEMBER = 'Only confirmed waitlist members can vote. Join above and confirm your email, then come back through the "Back to" link on the confirmation page. Already confirmed? Open the status link in your confirmation email and use its "Back to" link.';

/** The sign-in popup URL: it posts a builds token back to this page's origin only. */
export const buildsAuthUrl = ({ api = BUILDS_API, dn, origin }) =>
  `${String(api).replace(/\/$/, '')}/builds/auth?dn=${encodeURIComponent(dn)}&origin=${encodeURIComponent(origin)}`;

/**
 * The list of builds as HTML. Each card: title, author, summary, votes, a link
 * that opens the contributor's own c0mpute site in a new tab (never a frame),
 * a Vote button and a Report button. `votedId` marks the build this browser
 * voted for. A preview URL that is not a c0mpute gateway site is not linked.
 */
export function buildsListInner(list, { votedId = '', empty = 'No builds yet. Yours could be the first.' } = {}) {
  const rows = (list || [])
    .filter((b) => b && BUILD_ID.test(String(b.id)))
    .map((b) => {
      const votes = Number(b.votes) || 0;
      const voted = votedId === b.id;
      const preview = PREVIEW_URL.test(String(b.previewUrl))
        ? `<a class="pf-mw-preview" href="${esc(b.previewUrl)}" target="_blank" rel="noopener noreferrer nofollow ugc">Preview</a> <span class="pf-mw-note">Community preview on c0mpute, made by a contributor. It is not our site.</span>`
        : '';
      return (
        `<li class="pf-mw-build" data-build="${esc(b.id)}">` +
        `<p class="pf-mw-build-head"><strong class="pf-mw-build-title">${esc(b.title)}</strong> <span class="pf-mw-build-by">by ${esc(safeName(b.author))}</span>` +
        `${b.winner ? ' <span class="pf-mw-flag">Winner</span>' : ''}${b.changed ? ' <span class="pf-mw-flag">Changed since review</span>' : ''}</p>` +
        (b.summary ? `<p class="pf-mw-build-summary">${esc(b.summary)}</p>` : '') +
        (preview ? `<p class="pf-mw-build-preview">${preview}</p>` : '') +
        `<p class="pf-mw-build-actions"><span class="pf-mw-votes" data-votes>${esc(plural(votes, 'vote', 'votes'))}</span>` +
        (b.winner ? '' : ` <button type="button" class="pf-mw-btn" data-vote="${esc(b.id)}" aria-pressed="${voted ? 'true' : 'false'}">${voted ? 'Voted' : 'Vote'}</button>`) +
        ` <button type="button" class="pf-mw-linkbtn" data-report="${esc(b.id)}">Report</button></p>` +
        `</li>`
      );
    })
    .join('');
  return rows ? `<ul class="pf-mw-builds" role="list">${rows}</ul>` : `<p class="pf-mw-sub">${esc(empty)}</p>`;
}

/**
 * The "Start a build" panel for one step of the flow:
 *   signed out            a sign-in button
 *   signed in, no build   title, summary and name fields
 *   build not verified    the claim, the exact commands, a site id field, Verify
 *   verified, pending     waiting for approval
 *   listed / winner       it is on the list
 * `mine` is the API's own-build object ({ id, title, status, verified, claim }).
 */
export function buildsStartInner({ dn, signedIn = false, name = '', mine = null, message = '' } = {}) {
  const note = message ? `<p class="pf-mw-msg" role="status">${esc(message)}</p>` : '';
  const head = '<p class="pf-mw-heading"><strong>Start a build</strong></p>';
  if (!signedIn) {
    return `${head}<p class="pf-mw-sub">Sign in with CoinPay, publish your site on c0mpute under your own account, and submit it here.</p><p><button type="button" class="pf-mw-btn" data-act="signin">Sign in to start a build</button></p>${note}`;
  }
  if (!mine) {
    return (
      `${head}<form class="pf-mw-form" data-form="start">` +
      `<label>Title <input name="title" required minlength="3" maxlength="80"></label>` +
      `<label>Summary <input name="summary" maxlength="280"></label>` +
      `<label>Display name <input name="author" maxlength="40" value="${esc(String(name).includes('@') ? '' : name)}"></label>` +
      `<p class="pf-mw-sub">The display name is public. It cannot contain @.</p>` +
      `<p><button type="submit" class="pf-mw-btn">Start</button> <button type="button" class="pf-mw-linkbtn" data-act="signout">Sign out</button></p></form>${note}`
    );
  }
  if (mine.status === 'listed' || mine.status === 'winner') {
    return `${head}<p class="pf-mw-sub">Your build "${esc(mine.title)}" is on the list${mine.status === 'winner' ? ' and was picked as the winner' : ''}. Publishing a new version marks it as changed until it is reviewed again.</p>${note}`;
  }
  if (mine.verified) {
    return `${head}<p class="pf-mw-sub">Your build "${esc(mine.title)}" is verified and waiting for approval. It shows here once it is approved.</p>${note}`;
  }
  return (
    `${head}<p class="pf-mw-sub">Your build "${esc(mine.title)}" is started. Put your claim in the site, publish it, then verify.</p>` +
    `<p class="pf-mw-copy"><input class="pf-mw-input" readonly value="${esc(mine.claim)}" aria-label="Your claim"> <button type="button" class="pf-mw-btn" data-copy="${esc(mine.claim)}">Copy</button></p>` +
    `<pre class="pf-mw-cmd"><code>${esc(buildCommands({ dn, claim: mine.claim }))}</code></pre>` +
    `<p class="pf-mw-sub">c0mpute prints a site id (20 characters) and a URL. Paste the id here. Your site must be 25 MiB or less.</p>` +
    `<form class="pf-mw-form" data-form="verify"><label>Site id <input name="site" required pattern="[0-9a-fA-F]{20}" maxlength="80" autocomplete="off" spellcheck="false"></label>` +
    `<p><button type="submit" class="pf-mw-btn">Verify</button></p></form>${note}`
  );
}

/** The whole widget body: the list, then the start panel, each in its own container so one can refresh without the other. */
export function buildsInner(list, { dn, votedId = '', start = {} } = {}) {
  return `<div class="pf-mw-builds-list">${buildsListInner(list, { votedId })}</div><div class="pf-mw-builds-start">${buildsStartInner({ dn, ...start })}</div>`;
}

/** Styles for <pf-builds>: same approach as the other widgets, inheriting the page's look. */
export const BUILDS_CSS = [
  'pf-builds{display:block;margin:1.5em 0;max-width:42em}',
  'pf-builds .pf-mw-builds{list-style:none;margin:0 0 1em;padding:0;display:grid;gap:.6em}',
  'pf-builds .pf-mw-build,pf-builds .pf-mw-builds-start{border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:.8em;padding:.8em 1em}',
  'pf-builds .pf-mw-build p,pf-builds .pf-mw-builds-start p{margin:0 0 .5em}',
  'pf-builds .pf-mw-build-by,pf-builds .pf-mw-note,pf-builds .pf-mw-sub{opacity:.75;font-size:.92em}',
  'pf-builds .pf-mw-flag{font-size:.8em;border:1px solid currentColor;border-radius:.4em;padding:0 .4em}',
  'pf-builds .pf-mw-build-actions{display:flex;flex-wrap:wrap;gap:.6em;align-items:center;margin:0}',
  'pf-builds .pf-mw-votes{font-weight:700}',
  'pf-builds .pf-mw-linkbtn{background:none;border:0;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer;opacity:.75}',
  'pf-builds .pf-mw-form{display:grid;gap:.5em}',
  'pf-builds .pf-mw-form label{display:grid;gap:.2em}',
  'pf-builds .pf-mw-form input,pf-builds .pf-mw-input{font:inherit;color:inherit;background:transparent;border:1px solid color-mix(in srgb,currentColor 25%,transparent);border-radius:.5em;padding:.4em .6em;min-width:0}',
  'pf-builds .pf-mw-copy{display:flex;gap:.5em}',
  'pf-builds .pf-mw-copy .pf-mw-input{flex:1}',
  'pf-builds .pf-mw-cmd{overflow-x:auto;padding:.6em .8em;border-radius:.5em;border:1px solid color-mix(in srgb,currentColor 12%,transparent);font-size:.88em}',
  'pf-builds .pf-mw-msg{font-weight:700}',
].join('\n');
