/**
 * @profullstack/marketing-widgets in the browser. One script, drop-in:
 *
 *   <script type="module" src="https://cdn.jsdelivr.net/npm/@profullstack/marketing-widgets/src/widgets.js"></script>
 *   <pf-buy-a-day keywords="halloween,gifts"></pf-buy-a-day>
 *   <pf-referral-leaderboard dn="comp.lang"></pf-referral-leaderboard>
 *
 * <pf-buy-a-day> lists the next free doors on holi.days calendars and credits
 * every sale to this site (ref, default: this page's host). Attributes:
 *   ref              the site to credit (default location.hostname)
 *   keywords         comma-separated: matching calendars come first
 *   limit            how many doors (default 3)
 *   heading          the title line
 *   api              another holi.days server
 *   referrer-cookie  also credit the waitlist referrer who sent this visitor
 *                    (?ref=<code> or the wl_ref cookie): ref becomes <code>.<site>
 *   discount-pct     state the referral discount ("10% off a paid door with a
 *   commission-pct   referral link.") and what referrers earn. Whole numbers.
 *                    Without them the widget says nothing about money.
 *
 * If the element already holds HTML (baked at build time by buyADayHtml), it
 * shows that at once and replaces it with live offers, so taken doors drop off.
 * If the feed is down it keeps what it has; with nothing, it stays empty and hidden.
 *
 * <pf-referral-leaderboard dn api limit heading> shows a waitlist's top referrers
 * (handles or masked emails only), refreshing baked HTML from the live feed.
 *
 * <pf-referral-share> stays empty (hidden) until a signup: it listens for the
 * waitlist's `waitlist:joined` event and shows the new member's standing, link,
 * copy button and plain share links. Set `link` (and position, total, referrals,
 * bump) to render it straight away. It also records ?ref=<code> as a 30-day
 * first-touch cookie. With `commission-pct` / `discount-pct` it states the paid
 * referral terms ("Earn 20% of what people you refer pay. They get 10% off.");
 * without them it says nothing about money.
 */
import {
  buyADayInner,
  captureRef,
  composeRef,
  DEFAULT_API,
  fetchLeaderboard,
  fetchOffers,
  leaderboardInner,
  readRef,
  REFERRAL_CSS,
  REFERRALS_API,
  referralShareInner,
  WIDGET_CSS,
} from './core.js';

function ensureStyles(id = 'pf-mw-css', css = WIDGET_CSS) {
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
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
    let ref = this.getAttribute('ref') || location.hostname;
    if (this.hasAttribute('referrer-cookie')) ref = composeRef(ref, readRef({ href: location.href, cookie: document.cookie }));
    const offers = await fetchOffers({ api, ref, keywords: this.getAttribute('keywords') || '', limit: Number(this.getAttribute('limit')) || 3 });
    if (!offers.length) return;
    this.innerHTML = buyADayInner(offers, { api, ref, heading: this.getAttribute('heading') || undefined, commissionPct: this.getAttribute('commission-pct'), discountPct: this.getAttribute('discount-pct') });
  }
}

export class ReferralLeaderboard extends HTMLElement {
  connectedCallback() {
    ensureStyles('pf-mw-ref-css', REFERRAL_CSS);
    if (this._started) return;
    this._started = true;
    this.refresh();
  }

  async refresh() {
    const dn = this.getAttribute('dn') || location.hostname;
    const limit = Number(this.getAttribute('limit')) || 10;
    const entries = await fetchLeaderboard({ api: this.getAttribute('api') || REFERRALS_API, dn, limit });
    // A failed fetch and an empty board look the same: keep baked rows rather than blank them.
    if (!entries.length && this.querySelector('.pf-mw-board')) return;
    this.innerHTML = leaderboardInner(entries, { heading: this.getAttribute('heading') || undefined });
  }
}

export class ReferralShare extends HTMLElement {
  connectedCallback() {
    ensureStyles('pf-mw-ref-css', REFERRAL_CSS);
    if (this._started) return;
    this._started = true;
    captureRef(document, location.href);
    if (this.getAttribute('link')) {
      this.show({
        link: this.getAttribute('link'),
        position: this.getAttribute('position'),
        total: this.getAttribute('total'),
        referrals: Number(this.getAttribute('referrals')) || 0,
        bump: this.getAttribute('bump') ?? undefined,
      });
    }
    this._onJoined = (e) => e.detail?.referral && this.show({ bump: this.getAttribute('bump') ?? undefined, ...e.detail.referral });
    document.addEventListener('waitlist:joined', this._onJoined);
    this.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-copy]');
      if (!btn) return;
      navigator.clipboard?.writeText(btn.dataset.copy).then(() => { btn.textContent = 'Copied'; }, () => this.querySelector('input')?.select());
    });
  }

  disconnectedCallback() {
    if (this._onJoined) document.removeEventListener('waitlist:joined', this._onJoined);
  }

  show(referral) {
    const html = referralShareInner(referral, {
      ...(this.getAttribute('text') ? { text: this.getAttribute('text') } : {}),
      commissionPct: this.getAttribute('commission-pct'),
      discountPct: this.getAttribute('discount-pct'),
    });
    if (html) this.innerHTML = html;
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('pf-buy-a-day')) customElements.define('pf-buy-a-day', BuyADay);
  if (!customElements.get('pf-referral-leaderboard')) customElements.define('pf-referral-leaderboard', ReferralLeaderboard);
  if (!customElements.get('pf-referral-share')) customElements.define('pf-referral-share', ReferralShare);
}
