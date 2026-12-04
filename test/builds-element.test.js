import assert from 'node:assert/strict';
import { test } from 'node:test';

const ID = '00112233445566ff';
const MEMBER = `k3m9x2pq.${'A'.repeat(22)}`;
const LIST = { builds: [{ id: ID, title: 'One', author: 'Ada', summary: '', previewUrl: `https://gateway.c0mpute.com/s/${'ab'.repeat(10)}/`, votes: 0, changed: false, winner: false }] };

test('in the browser <pf-builds> keeps the member credential, takes a token only from the API origin, and votes as a member', async () => {
  // Just enough DOM to load the custom element and drive it by hand.
  const mem = new Map();
  const listeners = {};
  const replaced = [];
  const asked = [];
  let opened = '';
  globalThis.HTMLElement = class {};
  globalThis.customElements = { get: () => undefined, define() {} };
  globalThis.document = { getElementById: () => ({}) };
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  globalThis.location = { hostname: 'comp.lang.pit.world', origin: 'https://comp.lang.pit.world', pathname: '/', search: '?ref=abcdefgh', hash: `#pf-member=${MEMBER}` };
  globalThis.history = { replaceState: (_s, _t, url) => replaced.push(url) };
  globalThis.window = { addEventListener: (n, fn) => { listeners[n] = fn; }, removeEventListener() {}, open: (url) => { opened = url; }, prompt: () => 'spam' };
  globalThis.fetch = async (url, init = {}) => {
    asked.push({ url: String(url), method: init.method || 'GET', auth: init.headers?.authorization });
    if (String(url).includes('/vote')) return new Response(JSON.stringify({ ok: true, result: 'voted', votes: 1 }));
    return new Response(JSON.stringify(LIST));
  };
  const { Builds } = await import('../src/widgets.js');

  const el = new Builds();
  const boxes = { '.pf-mw-builds-list': { innerHTML: '' }, '.pf-mw-builds-start': { innerHTML: '' } };
  el.getAttribute = () => null;
  el.querySelector = (sel) => boxes[sel];
  el.addEventListener = () => {};
  el.contains = () => true;
  el.connectedCallback();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(el.dn, 'comp.lang', 'the list is the host without the relay suffix');
  assert.equal(mem.get('pf-builds-member:comp.lang'), MEMBER);
  assert.deepEqual(replaced, ['/?ref=abcdefgh'], 'the credential is taken out of the address bar');
  assert.match(boxes['.pf-mw-builds-list'].innerHTML, /data-vote="00112233445566ff"/);
  assert.match(boxes['.pf-mw-builds-start'].innerHTML, /Sign in to start a build/);
  assert.equal(asked[0].url, 'https://moshcoding.com/api/builds?dn=comp.lang');

  // Sign-in opens the popup on the API host, naming this page's origin.
  await el.onClick({ target: { closest: () => ({ dataset: { act: 'signin' } }) } });
  assert.equal(opened, 'https://moshcoding.com/builds/auth?dn=comp.lang&origin=https%3A%2F%2Fcomp.lang.pit.world');

  // A token message is taken only from the API origin, for this list.
  const good = { type: 'pf-builds-token', token: 'b1.x.y', name: 'Ada', dn: 'comp.lang', exp: Math.floor(Date.now() / 1000) + 3600 };
  listeners.message({ origin: 'https://gateway.c0mpute.com', data: good });
  listeners.message({ origin: 'https://evil.example', data: good });
  listeners.message({ origin: 'https://moshcoding.com', data: { ...good, dn: 'rec.horror' } });
  listeners.message({ origin: 'https://moshcoding.com', data: { ...good, type: 'pf-comments-token' } });
  assert.equal(mem.has('pf-builds-token:comp.lang'), false);
  assert.equal(el.session, null);
  listeners.message({ origin: 'https://moshcoding.com', data: good });
  assert.equal(el.session.token, 'b1.x.y');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(asked.at(-1).auth, 'Bearer b1.x.y', 'the refresh after sign-in asks for my build');
  assert.match(boxes['.pf-mw-builds-start'].innerHTML, /data-form="start"/);

  // An expired token is not a session.
  mem.set('pf-builds-token:comp.lang', JSON.stringify({ ...good, exp: 1 }));
  assert.equal(el.session, null);

  // Voting sends the member credential, then remembers the vote.
  const card = { querySelector: () => null, append() {} };
  const btn = { dataset: { vote: ID }, closest: () => card, disabled: false };
  await el.onClick({ target: { closest: () => btn } });
  const vote = asked.find((a) => a.url.endsWith(`/api/builds/${ID}/vote`));
  assert.deepEqual([vote.method, vote.auth], ['POST', `Bearer ${MEMBER}`]);
  assert.equal(mem.get('pf-builds-vote:comp.lang'), ID);

  // Without a credential nothing is sent and the visitor is told how to get one.
  mem.delete('pf-builds-member:comp.lang');
  const before = asked.length;
  let said = '';
  const lone = { querySelector: () => ({ set textContent(v) { said = v; } }), append() {} };
  await el.onClick({ target: { closest: () => ({ dataset: { vote: ID }, closest: () => lone }) } });
  assert.equal(asked.length, before);
  assert.match(said, /Only confirmed waitlist members can vote/);
});
