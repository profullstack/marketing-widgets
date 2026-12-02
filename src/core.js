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

/** The buy-a-day widget's inner HTML for a list of offers ('' when there are none). */
export function buyADayInner(offers, { heading = 'Put your product behind a door', api = DEFAULT_API, ref = '' } = {}) {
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
  'pf-buy-a-day .pf-mw-list{list-style:none;margin:0;padding:0;display:grid;gap:.4em}',
  'pf-buy-a-day .pf-mw-link{display:flex;align-items:center;gap:.6em;padding:.5em .6em;border-radius:.6em;text-decoration:none;color:inherit;border:1px solid color-mix(in srgb,currentColor 12%,transparent)}',
  'pf-buy-a-day .pf-mw-link:hover,pf-buy-a-day .pf-mw-link:focus-visible{border-color:currentColor}',
  'pf-buy-a-day .pf-mw-emoji{font-size:1.4em;line-height:1}',
  'pf-buy-a-day .pf-mw-what{flex:1;min-width:0}',
  'pf-buy-a-day .pf-mw-when{opacity:.7;font-size:.88em;white-space:nowrap}',
  'pf-buy-a-day .pf-mw-price{font-weight:700}',
  'pf-buy-a-day .pf-mw-more{margin:.7em 0 0;font-size:.9em}',
].join('\n');
