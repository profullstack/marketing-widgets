import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCommands,
  buildsAuthUrl,
  buildsHtml,
  buildsListInner,
  buildsStartInner,
  cleanMember,
  cleanSiteId,
  embedSnippet,
  fetchBuilds,
  listFromHost,
  readMemberFragment,
  reportBuild,
  siteNameFor,
  startBuild,
  verifyBuild,
  voteBuild,
} from '../src/index.js';

const ID = '00112233445566ff';
const SITE = 'ab'.repeat(10);
const MEMBER = `k3m9x2pq.${'A'.repeat(22)}`;
const BUILDS = [
  { id: ID, title: 'Fast <b>one</b>', author: 'Ada', summary: 'Static & quick.', previewUrl: `https://gateway.c0mpute.com/s/${SITE}/`, votes: 2, verifiedSeq: '7', changed: false, winner: false },
  { id: 'ffeeddccbbaa0099', title: 'Second', author: 'someone@example.com', summary: '', previewUrl: 'https://evil.example/phish', votes: 1, verifiedSeq: '9', changed: true, winner: false },
];

/** A fetch that records what it was asked and answers with `body`. */
const recorder = (body = {}, status = 200) => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : undefined });
    return new Response(JSON.stringify(body), { status });
  };
  return { calls, fetchImpl };
};

test('the list: every card has a preview link in a new tab, a vote button and a report button; no frames', () => {
  const html = buildsListInner(BUILDS);
  assert.match(html, /Fast &lt;b&gt;one&lt;\/b&gt;/, 'titles are escaped');
  assert.match(html, /Static &amp; quick\./);
  assert.match(html, new RegExp(`<a class="pf-mw-preview" href="https://gateway\\.c0mpute\\.com/s/${SITE}/" target="_blank" rel="noopener noreferrer nofollow ugc">Preview</a>`));
  assert.match(html, /Community preview on c0mpute, made by a contributor\. It is not our site\./);
  assert.match(html, /<span class="pf-mw-votes" data-votes>2 votes<\/span>/);
  assert.match(html, /1 vote</);
  assert.match(html, new RegExp(`<button type="button" class="pf-mw-btn" data-vote="${ID}" aria-pressed="false">Vote</button>`));
  assert.match(html, new RegExp(`data-report="${ID}">Report</button>`));
  assert.match(html, /Changed since review/);
  assert.doesNotMatch(html, /<iframe|<frame|<object|<embed|srcdoc/i);
  assert.doesNotMatch(html, /evil\.example/, 'a preview that is not a c0mpute gateway site is not linked');
  assert.doesNotMatch(html, /someone@example\.com/, 'an address is never shown as an author');
  assert.equal((html.match(/<a /g) || []).length, 1);
});

test('the list: voted state, winner, empty and junk rows', () => {
  assert.match(buildsListInner(BUILDS, { votedId: ID }), new RegExp(`data-vote="${ID}" aria-pressed="true">Voted</button>`));
  const won = buildsListInner([{ ...BUILDS[0], winner: true }]);
  assert.match(won, /Winner/);
  assert.doesNotMatch(won, /data-vote=/, 'the winner is no longer voted on');
  assert.equal(buildsListInner([]), '<p class="pf-mw-sub">No builds yet. Yours could be the first.</p>');
  assert.equal(buildsListInner([{ id: '"><script>', title: 'x' }, null]), '<p class="pf-mw-sub">No builds yet. Yours could be the first.</p>');
});

test('start a build: sign in, start, the claim with the exact commands, verify, waiting for approval', () => {
  const out = buildsStartInner({ dn: 'comp.lang' });
  assert.match(out, /data-act="signin">Sign in to start a build<\/button>/);
  assert.doesNotMatch(out, /<form/);

  const form = buildsStartInner({ dn: 'comp.lang', signedIn: true, name: 'Ada' });
  assert.match(form, /<form class="pf-mw-form" data-form="start">/);
  assert.match(form, /name="title" required minlength="3" maxlength="80"/);
  assert.match(form, /name="author" maxlength="40" value="Ada"/);
  assert.match(form, /cannot contain @/);
  assert.match(buildsStartInner({ dn: 'comp.lang', signedIn: true, name: 'a@b.co' }), /name="author" maxlength="40" value=""/);

  const claim = `pit-build-${'0'.repeat(40)}`;
  const started = buildsStartInner({ dn: 'comp.lang', signedIn: true, mine: { id: ID, title: 'Mine', status: 'pending', verified: false, claim } });
  assert.ok(started.includes(`mkdir -p site/.well-known &amp;&amp; echo &quot;${claim}&quot; &gt; site/.well-known/pit-build.txt\nc0mpute hosting publish ./site --name comp-lang`));
  assert.match(started, new RegExp(`data-copy="${claim}"`));
  assert.match(started, /<form class="pf-mw-form" data-form="verify"><label>Site id <input name="site" required/);
  assert.match(started, />Verify<\/button>/);
  assert.match(started, /25 MiB or less/);

  const waiting = buildsStartInner({ dn: 'comp.lang', signedIn: true, mine: { id: ID, title: 'Mine', status: 'pending', verified: true, claim } });
  assert.match(waiting, /verified and waiting for approval/);
  assert.doesNotMatch(waiting, /<form/);
  assert.match(buildsStartInner({ dn: 'comp.lang', signedIn: true, mine: { id: ID, title: 'Mine', status: 'listed', verified: true, claim } }), /is on the list\./);
  assert.match(buildsStartInner({ dn: 'comp.lang', signedIn: true, mine: null, message: 'Too <many>' }), /<p class="pf-mw-msg" role="status">Too &lt;many&gt;<\/p>/);
  // Signed out, a stale own build is not shown.
  assert.doesNotMatch(buildsStartInner({ dn: 'comp.lang', mine: { id: ID, title: 'Mine', status: 'pending', claim } }), /pit-build-/);
});

test('commands and names', () => {
  assert.equal(buildCommands({ dn: 'comp.lang' }), 'mkdir -p site/.well-known && echo "<your claim>" > site/.well-known/pit-build.txt\nc0mpute hosting publish ./site --name comp-lang');
  assert.equal(siteNameFor('Alt.Fan.Dragons'), 'alt-fan-dragons');
  assert.equal(siteNameFor(''), 'my-build');
  assert.equal(listFromHost('comp.lang.pit.world'), 'comp.lang');
  assert.equal(listFromHost('comp.lang'), 'comp.lang');
  assert.equal(buildsAuthUrl({ dn: 'comp.lang', origin: 'https://comp.lang.pit.world' }), 'https://moshcoding.com/builds/auth?dn=comp.lang&origin=https%3A%2F%2Fcomp.lang.pit.world');
});

test('site ids and member credentials are shape-checked before anything is sent', () => {
  assert.equal(cleanSiteId(` ${SITE.toUpperCase()} `), SITE);
  assert.equal(cleanSiteId(`https://gateway.c0mpute.com/s/${SITE}/`), SITE);
  for (const bad of ['', 'abc', `${SITE}0`, SITE.slice(1), `https://evil.example/s/${SITE}/`, `../${SITE}`, `${SITE.slice(0, 19)}g`]) assert.equal(cleanSiteId(bad), '', bad);
  assert.equal(cleanMember(MEMBER), MEMBER);
  for (const bad of ['', 'k3m9x2pq', `k3m9x2pq.${'A'.repeat(21)}`, `K3M9X2PQ.${'A'.repeat(22)}`, `${MEMBER} x`, `<b>.${'A'.repeat(22)}`]) assert.equal(cleanMember(bad), '', bad);
  assert.equal(readMemberFragment(`#pf-member=${MEMBER}`), MEMBER);
  assert.equal(readMemberFragment(`#top&pf-member=${MEMBER}&x=1`), MEMBER);
  assert.equal(readMemberFragment('#pf-member=nope'), '');
  assert.equal(readMemberFragment('#faq'), '');
  assert.equal(readMemberFragment(''), '');
});

test('fetchBuilds reads the list, sends the token when there is one, and never throws', async () => {
  const pub = recorder({ dn: 'comp.lang', builds: [...BUILDS, { id: 'junk' }], gateway: 'ok' });
  const got = await fetchBuilds({ dn: 'comp.lang', fetchImpl: pub.fetchImpl });
  assert.deepEqual([got.failed, got.builds.length, got.mine], [false, 2, null]);
  assert.equal(pub.calls[0].url, 'https://moshcoding.com/api/builds?dn=comp.lang');
  assert.equal(pub.calls[0].headers.authorization, undefined);

  const own = recorder({ builds: [], mine: { id: ID, status: 'pending' } });
  const me = await fetchBuilds({ api: 'https://api.test/', dn: 'comp.lang', token: 'b1.x.y', fetchImpl: own.fetchImpl });
  assert.equal(own.calls[0].url, 'https://api.test/api/builds?dn=comp.lang');
  assert.equal(own.calls[0].headers.authorization, 'Bearer b1.x.y');
  assert.equal(me.mine.id, ID);

  assert.equal((await fetchBuilds({ dn: 'comp.lang', fetchImpl: async () => { throw new Error('down'); } })).failed, true);
  assert.equal((await fetchBuilds({ dn: 'comp.lang', fetchImpl: recorder({ error: 'no' }, 500).fetchImpl })).failed, true);
  assert.equal((await fetchBuilds({ fetchImpl: pub.fetchImpl })).failed, true);
});

test('start, verify, vote and report call the API with the right credential', async () => {
  const s = recorder({ build: { id: ID, claim: 'pit-build-x' } }, 201);
  const started = await startBuild({ dn: 'comp.lang', token: 'b1.x.y', title: 'Mine', summary: 'Hi', author: 'Ada', fetchImpl: s.fetchImpl });
  assert.deepEqual([started.ok, started.status, started.build.id], [true, 201, ID]);
  assert.deepEqual(s.calls[0], { url: 'https://moshcoding.com/api/builds', method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer b1.x.y' }, body: { dn: 'comp.lang', title: 'Mine', summary: 'Hi', author: 'Ada' } });

  const v = recorder({ build: { id: ID, verified: true } });
  await verifyBuild({ id: ID, token: 'b1.x.y', siteId: `https://gateway.c0mpute.com/s/${SITE}/`, fetchImpl: v.fetchImpl });
  assert.deepEqual([v.calls[0].url, v.calls[0].method, v.calls[0].body], [`https://moshcoding.com/api/builds/${ID}/verify`, 'POST', { site_id: SITE }]);
  const badSite = await verifyBuild({ id: ID, token: 'b1.x.y', siteId: 'not-an-id', fetchImpl: v.fetchImpl });
  assert.deepEqual([badSite.ok, badSite.status, v.calls.length], [false, 400, 1], 'a bad site id is never sent');

  const vote = recorder({ ok: true, result: 'voted', votes: 3 });
  const voted = await voteBuild({ id: ID, member: MEMBER, fetchImpl: vote.fetchImpl });
  assert.equal(voted.votes, 3);
  assert.deepEqual([vote.calls[0].url, vote.calls[0].method, vote.calls[0].headers.authorization], [`https://moshcoding.com/api/builds/${ID}/vote`, 'POST', `Bearer ${MEMBER}`]);
  await voteBuild({ id: ID, member: MEMBER, remove: true, fetchImpl: vote.fetchImpl });
  assert.equal(vote.calls[1].method, 'DELETE');
  const stranger = await voteBuild({ id: ID, member: '', fetchImpl: vote.fetchImpl });
  assert.deepEqual([stranger.ok, stranger.status, vote.calls.length], [false, 401, 2], 'without a member credential nothing is sent');
  assert.match(stranger.error, /Only confirmed waitlist members can vote/);
  const refused = await voteBuild({ id: ID, member: MEMBER, fetchImpl: recorder({ error: 'Confirm your email to vote.' }, 403).fetchImpl });
  assert.deepEqual([refused.ok, refused.error], [false, 'Confirm your email to vote.']);

  const rep = recorder({ ok: true }, 201);
  assert.equal((await reportBuild({ id: ID, reason: '  spam  ', fetchImpl: rep.fetchImpl })).ok, true);
  assert.deepEqual([rep.calls[0].url, rep.calls[0].body, rep.calls[0].headers.authorization], [`https://moshcoding.com/api/builds/${ID}/report`, { reason: 'spam' }, undefined]);
  assert.equal((await reportBuild({ id: ID, reason: ' ', fetchImpl: rep.fetchImpl })).status, 400);
  assert.equal((await reportBuild({ id: '../admin', reason: 'spam', fetchImpl: rep.fetchImpl })).status, 400);
  assert.equal(rep.calls.length, 1);

  const down = await startBuild({ dn: 'comp.lang', token: 't', title: 'x', fetchImpl: async () => { throw new Error('down'); } });
  assert.deepEqual([down.ok, down.status], [false, 0]);
});

test('buildsHtml bakes the list and the start panel; the element carries dn for the live refresh', async () => {
  const html = await buildsHtml({ dn: 'comp.lang', builds: BUILDS });
  assert.match(html, /^<style id="pf-mw-builds-css">/);
  assert.match(html, /<pf-builds dn="comp.lang"><div class="pf-mw-builds-list"><ul class="pf-mw-builds" role="list">/);
  assert.match(html, /<div class="pf-mw-builds-start">.*Sign in to start a build/s);
  assert.doesNotMatch(html, /<iframe/i);
  assert.doesNotMatch(html, /\u2014/, 'no em dashes in the copy');

  const asked = recorder({ builds: BUILDS.slice(0, 1) });
  const live = await buildsHtml({ dn: 'comp.lang', api: 'https://api.test', fetchImpl: asked.fetchImpl, styles: false });
  assert.equal(asked.calls[0].url, 'https://api.test/api/builds?dn=comp.lang');
  assert.match(live, /^<pf-builds dn="comp.lang" api="https:\/\/api.test">/);
  assert.match(live, /Fast/);

  const down = await buildsHtml({ dn: 'comp.lang', fetchImpl: async () => { throw new Error('down'); }, styles: false });
  assert.match(down, /No builds yet\. Yours could be the first\./);
  await assert.rejects(() => buildsHtml({}), /needs dn/);
  assert.match(embedSnippet({ widget: 'builds', dn: 'comp.lang' }), /<pf-builds dn="comp.lang"><\/pf-builds>$/);
});

test('the browser file loads and defines every element', async () => {
  const defined = new Map();
  globalThis.HTMLElement = class {};
  globalThis.customElements = { get: (n) => defined.get(n), define: (n, c) => defined.set(n, c) };
  try {
    const mod = await import('../src/widgets.js');
    assert.deepEqual([...defined.keys()], ['pf-buy-a-day', 'pf-referral-leaderboard', 'pf-referral-share', 'pf-builds']);
    assert.equal(defined.get('pf-builds'), mod.Builds);
  } finally {
    delete globalThis.HTMLElement;
    delete globalThis.customElements;
  }
});
