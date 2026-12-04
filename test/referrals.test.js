import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buyADayHtml,
  captureRef,
  cleanCode,
  composeRef,
  embedSnippet,
  fetchLeaderboard,
  leaderboardInner,
  maskEmail,
  readRef,
  referralLeaderboardHtml,
  referralShareHtml,
  referralShareInner,
  safeName,
  shareLinks,
  WIDGETS,
} from '../src/index.js';

const ENTRIES = [
  { rank: 1, name: 'riot <coder>', handle: true, referrals: 5 },
  { rank: 2, name: 'a***@d***.com', handle: false, referrals: 1 },
];

test('codes and composed refs stay inside what holi.days accepts ([a-z0-9.-])', () => {
  assert.equal(cleanCode('K3M9X2PQ'), 'k3m9x2pq');
  assert.equal(cleanCode('bad code'), '');
  assert.equal(composeRef('https://comp.lang.pit.world/', 'k3m9x2pq'), 'k3m9x2pq.comp.lang.pit.world');
  assert.equal(composeRef('comp.lang.pit.world', ''), 'comp.lang.pit.world');
  assert.match(composeRef('x.pit.world', 'abcdefgh'), /^[a-z0-9.-]+$/);
});

test('attribution: ?ref wins over nothing, an existing cookie is first touch', () => {
  assert.equal(readRef({ href: 'https://x.pit.world/?ref=abcdefgh' }), 'abcdefgh');
  assert.equal(readRef({ cookie: 'a=1; wl_ref=zzzzzzzz; b=2' }), 'zzzzzzzz');
  assert.equal(readRef({ href: 'https://x.pit.world/', cookie: '' }), '');
  const doc = { cookie: '' };
  assert.equal(captureRef(doc, 'https://x.pit.world/?ref=abcdefgh'), 'abcdefgh');
  assert.match(doc.cookie, /^wl_ref=abcdefgh; Max-Age=2592000; Path=\/; SameSite=Lax; Secure$/);
  const taken = { cookie: 'wl_ref=firsttch' };
  assert.equal(captureRef(taken, 'https://x.pit.world/?ref=secondxx'), 'firsttch');
  assert.equal(taken.cookie, 'wl_ref=firsttch', 'a later link never replaces the first referrer');
});

test('masking: never a full email on a leaderboard', () => {
  assert.equal(maskEmail('anthony@profullstack.com'), 'a***@p***.com');
  assert.equal(safeName('leak@example.com'), 'l***@e***.com');
  assert.equal(safeName('a***@d***.com'), 'a***@d***.com');
  assert.doesNotMatch(leaderboardInner([{ rank: 1, name: 'leak@example.com', referrals: 2 }]), /leak@example\.com/);
});

test('leaderboard markup escapes, pluralizes and has an empty state', () => {
  const html = leaderboardInner(ENTRIES);
  assert.match(html, /riot &lt;coder&gt;/);
  assert.match(html, /5 referrals/);
  assert.match(html, /1 referral</);
  assert.match(leaderboardInner([]), /No referrals yet/);
});

test('fetchLeaderboard asks the waitlist API and never throws', async () => {
  let asked = '';
  const ok = async (url) => {
    asked = url;
    return new Response(JSON.stringify({ dn: 'comp.lang', entries: ENTRIES }), { status: 200 });
  };
  assert.equal((await fetchLeaderboard({ dn: 'comp.lang', limit: 5, fetchImpl: ok })).length, 2);
  assert.equal(asked, 'https://moshcoding.com/api/waitlist/referrals/leaderboard?dn=comp.lang&limit=5');
  assert.deepEqual(await fetchLeaderboard({ dn: 'x', fetchImpl: async () => { throw new Error('down'); } }), []);
  assert.deepEqual(await fetchLeaderboard({ dn: 'x', fetchImpl: async () => new Response('no', { status: 500 }) }), []);
  assert.deepEqual(await fetchLeaderboard({}), []);
});

test('referralLeaderboardHtml bakes rows (works with no JS) and carries attributes', async () => {
  const html = await referralLeaderboardHtml({ dn: 'comp.lang', entries: ENTRIES, limit: 5 });
  assert.match(html, /^<style id="pf-mw-ref-css">/);
  assert.match(html, /<pf-referral-leaderboard dn="comp.lang" limit="5">/);
  assert.match(html, /<ol class="pf-mw-board"/);
  const fetched = await referralLeaderboardHtml({ dn: 'comp.lang', fetchImpl: async () => new Response(JSON.stringify({ entries: [] })) , styles: false });
  assert.match(fetched, /^<pf-referral-leaderboard dn="comp.lang">.*No referrals yet/);
  await assert.rejects(referralLeaderboardHtml({}), /needs dn/);
});

test('share panel: standing, link, copy and plain share links, no money promised', () => {
  const r = { code: 'abcdefgh', link: 'https://x.pit.world/?ref=abcdefgh', position: 4, total: 40, referrals: 1, bump: 3 };
  const html = referralShareInner(r);
  assert.match(html, /You are #4 of 40, 1 person referred\./);
  assert.match(html, /moves you up 3 places/);
  assert.match(html, /data-copy="https:\/\/x.pit.world\/\?ref=abcdefgh"/);
  for (const n of ['X', 'Bluesky', 'LinkedIn', 'Email']) assert.match(html, new RegExp(`>${n}<`));
  assert.doesNotMatch(html, /<script|\$\d|commission|earn|cash/i);
  assert.equal(referralShareInner(null), '');
  assert.equal(referralShareHtml({ bump: 5 }), '<pf-referral-share bump="5"></pf-referral-share>');
  assert.match(referralShareHtml({ referral: r, bump: 1 }), /moves you up 1 place\./);
  const links = shareLinks(r.link, 'Join');
  assert.equal(links.length, 4);
  assert.ok(links.every((l) => /^(https:|mailto:)/.test(l.href)));
});

test('buy-a-day can credit the waitlist referrer too', async () => {
  const html = await buyADayHtml({ ref: 'x.pit.world', offers: [], referrerCookie: true });
  assert.equal(html, '<pf-buy-a-day ref="x.pit.world" limit="3" referrer-cookie></pf-buy-a-day>');
});

test('snippets and the widget list include the referral widgets', () => {
  assert.deepEqual(WIDGETS.map((w) => w.tag), ['pf-buy-a-day', 'pf-referral-leaderboard', 'pf-referral-share', 'pf-builds']);
  const s = embedSnippet({ widget: 'referral-leaderboard', dn: 'comp.lang' });
  assert.equal(s.split('\n').length, 2);
  assert.match(s, /<pf-referral-leaderboard dn="comp.lang"><\/pf-referral-leaderboard>$/);
  const out = execFileSync(process.execPath, [fileURLToPath(new URL('../bin/marketing-widgets.js', import.meta.url)), 'list'], { encoding: 'utf8' });
  assert.match(out, /referral-leaderboard\s+<pf-referral-leaderboard>/);
});
