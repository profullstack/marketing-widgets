import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buyADayHtml, buyADayInner, cleanRef, embedSnippet, fetchOffers } from '../src/index.js';

const OFFERS = [
  { calendar: 'hanukkah', name: 'Hanukkah', emoji: '🕎', year: 2026, door: 1, date: '2026-12-05', price: 29, doorsLeft: 8, bookUrl: 'https://holi.days.pit.world/book/hanukkah/2026/1?ref=x.pit.world', calendarUrl: '' },
  { calendar: 'advent', name: 'Advent <b>', emoji: '🎄', year: 2026, door: 3, date: '2026-12-03', price: 49, doorsLeft: 22, bookUrl: 'https://holi.days.pit.world/book/advent/2026/3?ref=x.pit.world', calendarUrl: '' },
];

test('cleanRef keeps a bare host', () => {
  assert.equal(cleanRef('https://Mums.Flower/path?q=1'), 'mums.flower');
  assert.equal(cleanRef(''), '');
});

test('fetchOffers asks with keywords and ref; never throws', async () => {
  let asked = '';
  const ok = async (url) => {
    asked = url;
    return new Response(JSON.stringify({ offers: OFFERS }), { status: 200 });
  };
  const got = await fetchOffers({ ref: 'https://x.pit.world/', keywords: 'hanukkah, gifts', limit: 2, fetchImpl: ok });
  assert.equal(got.length, 2);
  assert.match(asked, /\/api\/v1\/offers\?limit=2&keywords=hanukkah%2Cgifts&ref=x.pit.world$/);
  assert.deepEqual(await fetchOffers({ fetchImpl: async () => { throw new Error('down'); } }), []);
  assert.deepEqual(await fetchOffers({ fetchImpl: async () => new Response('no', { status: 500 }) }), []);
});

test('markup escapes and links every door', () => {
  const html = buyADayInner(OFFERS, { ref: 'x.pit.world' });
  assert.match(html, /Advent &lt;b&gt;/);
  assert.match(html, /book\/hanukkah\/2026\/1\?ref=x.pit.world/);
  assert.match(html, /\/book\?ref=x.pit.world/);
  assert.equal(buyADayInner([]), '');
});

test('baked element carries attributes, styles and the offers', async () => {
  const html = await buyADayHtml({ ref: 'x.pit.world', keywords: ['hanukkah'], offers: OFFERS });
  assert.match(html, /^<style id="pf-mw-css">/);
  assert.match(html, /<pf-buy-a-day ref="x.pit.world" keywords="hanukkah" limit="3">/);
  assert.match(html, /Hanukkah/);
  const empty = await buyADayHtml({ offers: [] });
  assert.equal(empty, '<pf-buy-a-day limit="3"></pf-buy-a-day>');
});

test('snippet is two lines', () => {
  const s = embedSnippet({ ref: 'board.saas', keywords: 'black friday' });
  assert.equal(s.split('\n').length, 2);
  assert.match(s, /<pf-buy-a-day ref="board.saas" keywords="black friday"><\/pf-buy-a-day>/);
});
