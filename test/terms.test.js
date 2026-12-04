import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buyADayHtml, buyADayInner, cleanPct, referralShareHtml, referralShareInner, referralTermsText, VERSION } from '../src/index.js';

const OFFERS = [
  { calendar: 'advent', name: 'Advent', emoji: '🎄', year: 2026, door: 3, date: '2026-12-03', price: 0, doorsLeft: 22, bookUrl: 'https://holi.days.pit.world/book/advent/2026/3?ref=x.pit.world', calendarUrl: '' },
];
const REFERRAL = { code: 'abcdefgh', link: 'https://x.pit.world/?ref=abcdefgh', position: 4, total: 40, referrals: 1, bump: 3 };
const MONEY = /\d+%|earn|commission|pf-mw-terms/i;

test('a percentage is a whole number from 1 to 100, else absent', () => {
  assert.equal(cleanPct('20'), 20);
  assert.equal(cleanPct(10), 10);
  assert.equal(cleanPct(100), 100);
  for (const bad of [undefined, null, '', ' ', '0', 0, '-5', '101', '12.5', 'lots', '20%', NaN]) assert.equal(cleanPct(bad), 0, String(bad));
});

test('the terms in words come from the numbers given, never from a default', () => {
  assert.equal(referralTermsText({ commissionPct: 20, discountPct: 10 }), 'Earn 20% of what people you refer pay. They get 10% off.');
  assert.equal(referralTermsText({ commissionPct: '35', discountPct: '5' }), 'Earn 35% of what people you refer pay. They get 5% off.');
  assert.equal(referralTermsText({ commissionPct: 20 }), 'Earn 20% of what people you refer pay.');
  assert.equal(referralTermsText({ discountPct: 10 }), 'People you refer get 10% off.');
  assert.equal(referralTermsText({ commissionPct: 20, discountPct: 10 }, 'offer'), '10% off a paid door with a referral link. Referrers earn 20% of what the buyer pays.');
  assert.equal(referralTermsText({ discountPct: 15 }, 'offer'), '15% off a paid door with a referral link.');
  for (const none of [undefined, {}, { commissionPct: 0, discountPct: 0 }, { commissionPct: '', discountPct: null }, { commissionPct: 'x' }]) {
    assert.equal(referralTermsText(none), '');
    assert.equal(referralTermsText(none, 'offer'), '');
  }
});

test('share panel: states the terms when given them, keeps the place-bump line', () => {
  const html = referralShareInner(REFERRAL, { commissionPct: 20, discountPct: 10 });
  assert.match(html, /<p class="pf-mw-terms">Earn 20% of what people you refer pay\. They get 10% off\.<\/p>/);
  assert.match(html, /moves you up 3 places/);
  assert.match(html, /data-copy="https:\/\/x.pit.world\/\?ref=abcdefgh"/);
  assert.match(referralShareInner(REFERRAL, { commissionPct: 25, discountPct: 5 }), /Earn 25% of what people you refer pay\. They get 5% off\./);
  assert.match(referralShareInner(REFERRAL, { text: 'Join me', commissionPct: 20 }), /subject=Join%20me/);
});

test('share panel: without the numbers nothing about money is rendered and the HTML is what 0.2.0 made', () => {
  const plain = referralShareInner(REFERRAL);
  assert.doesNotMatch(plain, MONEY);
  for (const opts of [{}, { commissionPct: 0, discountPct: 0 }, { commissionPct: '', discountPct: undefined }, { commissionPct: 'nope', discountPct: -3 }]) assert.equal(referralShareInner(REFERRAL, opts), plain);
  assert.equal(referralShareHtml({ bump: 5 }), '<pf-referral-share bump="5"></pf-referral-share>');
  assert.equal(referralShareHtml({ bump: 5, commissionPct: 0, discountPct: 0 }), '<pf-referral-share bump="5"></pf-referral-share>');
  assert.equal(referralShareHtml({ referral: REFERRAL }), `<pf-referral-share>${plain}</pf-referral-share>`);
});

test('share element: the attributes carry the numbers to the browser, baked or empty', () => {
  assert.equal(referralShareHtml({ bump: 3, commissionPct: 20, discountPct: 10 }), '<pf-referral-share bump="3" commission-pct="20" discount-pct="10"></pf-referral-share>');
  const filled = referralShareHtml({ referral: REFERRAL, commissionPct: 20, discountPct: 10 });
  assert.match(filled, /^<pf-referral-share commission-pct="20" discount-pct="10">/);
  assert.match(filled, /Earn 20% of what people you refer pay\. They get 10% off\./);
});

test('buy-a-day: the offer states the discount when given it, and nothing about money otherwise', async () => {
  const plain = buyADayInner(OFFERS, { ref: 'x.pit.world' });
  assert.doesNotMatch(plain, MONEY);
  assert.equal(buyADayInner(OFFERS, { ref: 'x.pit.world', discountPct: 0, commissionPct: '' }), plain);
  const withTerms = buyADayInner(OFFERS, { ref: 'x.pit.world', discountPct: 10 });
  assert.match(withTerms, /<p class="pf-mw-terms">10% off a paid door with a referral link\.<\/p>/);
  assert.equal(withTerms.replace(/<p class="pf-mw-terms">.*?<\/p>/, ''), plain);
  assert.match(buyADayInner(OFFERS, { discountPct: 10, commissionPct: 20 }), /10% off a paid door with a referral link\. Referrers earn 20% of what the buyer pays\./);
  assert.equal(buyADayInner([], { discountPct: 10 }), '');

  const baked = await buyADayHtml({ ref: 'x.pit.world', offers: OFFERS, referrerCookie: true, commissionPct: 20, discountPct: 10, styles: false });
  assert.match(baked, /^<pf-buy-a-day ref="x.pit.world" limit="3" referrer-cookie commission-pct="20" discount-pct="10">/);
  assert.match(baked, /10% off a paid door with a referral link\./);
  const before = await buyADayHtml({ ref: 'x.pit.world', offers: OFFERS, referrerCookie: true, styles: false });
  assert.match(before, /^<pf-buy-a-day ref="x.pit.world" limit="3" referrer-cookie>/);
  assert.doesNotMatch(before, MONEY);
  assert.equal(await buyADayHtml({ ref: 'x.pit.world', offers: [], referrerCookie: true }), '<pf-buy-a-day ref="x.pit.world" limit="3" referrer-cookie></pf-buy-a-day>');
});

test('in the browser the elements read commission-pct and discount-pct', async () => {
  // Just enough DOM to load the custom elements and drive them by hand.
  const had = { HTMLElement: globalThis.HTMLElement, customElements: globalThis.customElements, document: globalThis.document, location: globalThis.location, fetch: globalThis.fetch };
  globalThis.HTMLElement = class {};
  globalThis.customElements = { get: () => undefined, define() {} };
  globalThis.document = { cookie: '', getElementById: () => ({}) };
  globalThis.location = { hostname: 'x.pit.world', href: 'https://x.pit.world/' };
  globalThis.fetch = async () => new Response(JSON.stringify({ offers: OFFERS }));
  try {
    const { BuyADay, ReferralShare } = await import('../src/widgets.js');
    const el = (Cls, attrs) => {
      const e = new Cls();
      e.getAttribute = (k) => attrs[k] ?? null;
      e.hasAttribute = (k) => k in attrs;
      return e;
    };
    const share = el(ReferralShare, { 'commission-pct': '20', 'discount-pct': '10' });
    share.show(REFERRAL);
    assert.match(share.innerHTML, /Earn 20% of what people you refer pay\. They get 10% off\./);
    const plainShare = el(ReferralShare, {});
    plainShare.show(REFERRAL);
    assert.equal(plainShare.innerHTML, referralShareInner(REFERRAL));

    const offer = el(BuyADay, { 'discount-pct': '10' });
    await offer.refresh();
    assert.match(offer.innerHTML, /10% off a paid door with a referral link\./);
    const plainOffer = el(BuyADay, {});
    await plainOffer.refresh();
    assert.doesNotMatch(plainOffer.innerHTML, MONEY);
  } finally {
    for (const [k, v] of Object.entries(had)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
});

test('version is 0.4.0', () => {
  assert.equal(VERSION, '0.4.0');
});
