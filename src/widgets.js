/**
 * @profullstack/marketing-widgets in the browser. One script, drop-in:
 *
 *   <script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
 *   <pf-buy-a-day keywords="halloween,gifts"></pf-buy-a-day>
 *
 * <pf-buy-a-day> lists the next free doors on holi.days calendars and credits
 * every sale to this site (ref, default: this page's host). Attributes:
 *   ref        the site to credit (default location.hostname)
 *   keywords   comma-separated: matching calendars come first
 *   limit      how many doors (default 3)
 *   heading    the title line
 *   api        another holi.days server
 *
 * If the element already holds HTML (baked at build time by buyADayHtml), it
 * shows that at once and replaces it with live offers, so taken doors drop off.
 * If the feed is down it keeps what it has; with nothing, it stays empty and hidden.
 */
import { buyADayInner, DEFAULT_API, fetchOffers, WIDGET_CSS } from './core.js';

function ensureStyles() {
  if (document.getElementById('pf-mw-css')) return;
  const style = document.createElement('style');
  style.id = 'pf-mw-css';
  style.textContent = WIDGET_CSS;
  document.head.append(style);
}

export class BuyADay extends HTMLElement {
  connectedCallback() {
    ensureStyles();
    if (this._started) return;
    this._started = true;
    this.refresh();
  }

  async refresh() {
    const api = this.getAttribute('api') || DEFAULT_API;
    const ref = this.getAttribute('ref') || location.hostname;
    const offers = await fetchOffers({ api, ref, keywords: this.getAttribute('keywords') || '', limit: Number(this.getAttribute('limit')) || 3 });
    if (!offers.length) return;
    this.innerHTML = buyADayInner(offers, { api, ref, heading: this.getAttribute('heading') || undefined });
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('pf-buy-a-day')) customElements.define('pf-buy-a-day', BuyADay);
