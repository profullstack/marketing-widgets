#!/usr/bin/env node
/**
 * marketing-widgets: embed and preview the Profullstack marketing widgets.
 *
 *   marketing-widgets list                                every widget
 *   marketing-widgets snippet [--widget name] [--ref site] [--keywords a,b] [--dn list]   the two-line embed
 *   marketing-widgets html [--ref site] [--keywords a,b]  baked buy-a-day HTML (live offers inside)
 *   marketing-widgets offers [--ref site] [--keywords a,b] [--json]       what it would sell now
 *   marketing-widgets leaderboard --dn <list> [--limit 10] [--json|--html] top referrers on a waitlist
 *   marketing-widgets builds --dn <list> [--json|--html]                  community builds of a waitlist name
 */
import { buildsHtml, buyADayHtml, embedSnippet, fetchBuilds, fetchLeaderboard, fetchOffers, referralLeaderboardHtml, VERSION, WIDGETS } from '../src/index.js';

const args = process.argv.slice(2);
const flag = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const opts = { ref: flag('ref') ?? '', keywords: flag('keywords') ?? '', limit: Number(flag('limit')) || undefined, api: flag('api') };
if (!opts.api) delete opts.api;

const HELP = `marketing-widgets ${VERSION}

  marketing-widgets list
  marketing-widgets snippet [--widget buy-a-day|referral-leaderboard|referral-share|builds] [--ref yoursite.com] [--keywords a,b] [--dn list]
  marketing-widgets html    [--ref yoursite.com] [--keywords a,b]
  marketing-widgets offers  [--ref yoursite.com] [--keywords a,b] [--json]
  marketing-widgets leaderboard --dn comp.lang [--limit 10] [--json|--html]
  marketing-widgets builds --dn comp.lang [--json|--html]
`;

switch (args[0]) {
  case 'list':
    for (const w of WIDGETS) console.log(`${w.name.padEnd(21)} <${w.tag}>  ${w.sells}`);
    break;
  case 'snippet':
    console.log(embedSnippet({ ...opts, widget: flag('widget') || 'buy-a-day', dn: flag('dn') || '' }));
    break;
  case 'html':
    console.log(await buyADayHtml({ ...opts, limit: opts.limit || 3 }));
    break;
  case 'offers': {
    const offers = await fetchOffers({ ...opts, limit: opts.limit || 3 });
    if (args.includes('--json')) console.log(JSON.stringify(offers, null, 2));
    else if (!offers.length) console.log('No offers right now.');
    else for (const o of offers) console.log(`${o.emoji} ${o.name} door ${o.door} (${o.date})  $${o.price}  ${o.bookUrl}`);
    break;
  }
  case 'leaderboard': {
    const dn = flag('dn');
    if (!dn) {
      console.error('leaderboard needs --dn <waitlist name>');
      process.exitCode = 2;
      break;
    }
    const lb = { dn, limit: opts.limit || 10, ...(opts.api ? { api: opts.api } : {}) };
    if (args.includes('--html')) {
      console.log(await referralLeaderboardHtml(lb));
      break;
    }
    const entries = await fetchLeaderboard(lb);
    if (args.includes('--json')) console.log(JSON.stringify(entries, null, 2));
    else if (!entries.length) console.log(`No referrals on ${dn} yet.`);
    else for (const e of entries) console.log(`#${e.rank}  ${e.name}  ${e.referrals}`);
    break;
  }
  case 'builds': {
    const dn = flag('dn');
    if (!dn) {
      console.error('builds needs --dn <waitlist name>');
      process.exitCode = 2;
      break;
    }
    const q = { dn, ...(opts.api ? { api: opts.api } : {}) };
    if (args.includes('--html')) {
      console.log(await buildsHtml(q));
      break;
    }
    const { builds, failed } = await fetchBuilds(q);
    if (args.includes('--json')) console.log(JSON.stringify(builds, null, 2));
    else if (failed) console.log(`Could not read the builds of ${dn}.`);
    else if (!builds.length) console.log(`No builds of ${dn} yet.`);
    else for (const b of builds) console.log(`${String(b.votes).padStart(3)}  ${b.title}  by ${b.author}  ${b.previewUrl}`);
    break;
  }
  case undefined:
  case 'help':
  case '--help':
    console.log(HELP);
    break;
  default:
    console.log(HELP);
    process.exitCode = 2;
}
