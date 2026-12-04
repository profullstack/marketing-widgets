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
 *
 * <pf-builds dn api> lists the community builds of a waitlist name (baked HTML
 * refreshed from GET {api}/api/builds?dn=). Each build links to the
 * contributor's own c0mpute site in a new tab: it is never framed and nothing
 * of it loads on this page. Confirmed waitlist members vote (the member
 * credential arrives in the #pf-member= fragment of the link back from the
 * confirmation email and is kept in localStorage); anyone can report. "Start a
 * build" signs in through a popup on the API host, shows the claim and the
 * exact commands, and verifies the published site id.
 */
import {
  BUILDS_API,
  BUILDS_CSS,
  buildsAuthUrl,
  buildsListInner,
  buildsStartInner,
  fetchBuilds,
  listFromHost,
  NOT_A_MEMBER,
  readMemberFragment,
  cleanMember,
  reportBuild,
  startBuild,
  verifyBuild,
  voteBuild,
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

const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } },
};

export class Builds extends HTMLElement {
  connectedCallback() {
    ensureStyles('pf-mw-builds-css', BUILDS_CSS);
    if (this._started) return;
    this._started = true;
    this.dn = this.getAttribute('dn') || listFromHost(location.hostname);
    this.api = this.getAttribute('api') || BUILDS_API;
    this.mine = null;
    this.takeMemberFromUrl();
    // Baked markup has both containers; a bare element gets them now.
    if (!this.querySelector('.pf-mw-builds-list')) this.innerHTML = '<div class="pf-mw-builds-list"></div><div class="pf-mw-builds-start"></div>';
    this._onMessage = (e) => this.onToken(e);
    window.addEventListener('message', this._onMessage);
    this.addEventListener('click', (e) => this.onClick(e));
    this.addEventListener('submit', (e) => this.onSubmit(e));
    this.renderStart();
    this.refresh();
  }

  disconnectedCallback() {
    if (this._onMessage) window.removeEventListener('message', this._onMessage);
  }

  key(what) { return `pf-builds-${what}:${this.dn}`; }

  /** A confirmed member arriving from their confirmation email: keep the credential, drop it from the address bar. */
  takeMemberFromUrl() {
    const cred = readMemberFragment(location.hash);
    if (!cred) return;
    store.set(this.key('member'), cred);
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* leave the fragment */ }
  }

  get member() { return cleanMember(store.get(this.key('member'))); }

  /** The stored builds token ({ token, name, exp }), or null once it has expired. */
  get session() {
    try {
      const s = JSON.parse(store.get(this.key('token')) || 'null');
      return s && s.token && s.exp * 1000 > Date.now() ? s : null;
    } catch { return null; }
  }

  /** The popup's answer: only from the API's own origin, only for this list. */
  onToken(e) {
    let apiOrigin = '';
    try { apiOrigin = new URL(this.api).origin; } catch { return; }
    const d = e.data;
    if (e.origin !== apiOrigin || !d || d.type !== 'pf-builds-token' || d.dn !== this.dn || typeof d.token !== 'string') return;
    store.set(this.key('token'), JSON.stringify({ token: d.token, name: String(d.name || ''), exp: Number(d.exp) || 0 }));
    this.renderStart();
    this.refresh();
  }

  async refresh() {
    const s = this.session;
    const r = await fetchBuilds({ api: this.api, dn: this.dn, token: s ? s.token : '' });
    // The feed is down: keep the baked list rather than blank it.
    if (r.failed) return;
    this.mine = r.mine;
    this.querySelector('.pf-mw-builds-list').innerHTML = buildsListInner(r.builds, { votedId: store.get(this.key('vote')) });
    this.renderStart();
  }

  renderStart(message = '') {
    const s = this.session;
    this.querySelector('.pf-mw-builds-start').innerHTML = buildsStartInner({ dn: this.dn, signedIn: Boolean(s), name: s ? s.name : '', mine: s ? this.mine : null, message });
  }

  say(el, text) {
    let p = el.querySelector(':scope > .pf-mw-msg');
    if (!p) { p = document.createElement('p'); p.className = 'pf-mw-msg'; p.setAttribute('role', 'status'); el.append(p); }
    p.textContent = text;
  }

  async onClick(e) {
    const t = e.target.closest?.('[data-vote],[data-report],[data-act],[data-copy]');
    if (!t || !this.contains(t)) return;
    if (t.dataset.copy) {
      navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => {});
    } else if (t.dataset.act === 'signin') {
      window.open(buildsAuthUrl({ api: this.api, dn: this.dn, origin: location.origin }), 'pf-builds-auth', 'popup,width=480,height=680');
    } else if (t.dataset.act === 'signout') {
      store.set(this.key('token'), '');
      this.mine = null;
      this.renderStart();
    } else if (t.dataset.vote) {
      const card = t.closest('.pf-mw-build');
      const id = t.dataset.vote;
      if (!this.member) return this.say(card, NOT_A_MEMBER);
      const remove = store.get(this.key('vote')) === id;
      t.disabled = true;
      const r = await voteBuild({ api: this.api, id, member: this.member, remove });
      t.disabled = false;
      if (!r.ok) return this.say(card, r.error || 'Could not record that vote.');
      store.set(this.key('vote'), remove ? '' : id);
      this.refresh();
    } else if (t.dataset.report) {
      const card = t.closest('.pf-mw-build');
      const reason = window.prompt('What is wrong with this build?');
      if (!reason) return;
      const r = await reportBuild({ api: this.api, id: t.dataset.report, reason });
      this.say(card, r.ok ? 'Reported. Thank you.' : r.error || 'Could not send that report.');
    }
  }

  async onSubmit(e) {
    const form = e.target.closest?.('[data-form]');
    if (!form) return;
    e.preventDefault();
    const s = this.session;
    if (!s) return this.renderStart('Your sign-in expired. Sign in again.');
    const f = new FormData(form);
    const r = form.dataset.form === 'start'
      ? await startBuild({ api: this.api, dn: this.dn, token: s.token, title: f.get('title'), summary: f.get('summary'), author: f.get('author') })
      : await verifyBuild({ api: this.api, id: this.mine?.id, token: s.token, siteId: f.get('site') });
    if (r.status === 401) store.set(this.key('token'), '');
    if (r.build) this.mine = { ...this.mine, ...r.build };
    this.renderStart(r.ok ? '' : r.error || 'That did not work. Try again.');
  }
}

if (typeof customElements !== 'undefined') {
  if (!customElements.get('pf-buy-a-day')) customElements.define('pf-buy-a-day', BuyADay);
  if (!customElements.get('pf-referral-leaderboard')) customElements.define('pf-referral-leaderboard', ReferralLeaderboard);
  if (!customElements.get('pf-referral-share')) customElements.define('pf-referral-share', ReferralShare);
  if (!customElements.get('pf-builds')) customElements.define('pf-builds', Builds);
}
