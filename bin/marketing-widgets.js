#!/usr/bin/env node
/**
 * marketing-widgets: embed and preview the Profullstack marketing widgets.
 *
 *   marketing-widgets list                                every widget
 *   marketing-widgets snippet [--ref site] [--keywords a,b] [--limit 3]   the two-line embed
 *   marketing-widgets html [--ref site] [--keywords a,b]  baked HTML (live offers inside)
 *   marketing-widgets offers [--ref site] [--keywords a,b] [--json]       what it would sell now
 */
import { buyADayHtml, embedSnippet, fetchOffers, VERSION, WIDGETS } from '../src/index.js';

const args = process.argv.slice(2);
const flag = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const opts = { ref: flag('ref') ?? '', keywords: flag('keywords') ?? '', limit: Number(flag('limit')) || 3, api: flag('api') };
if (!opts.api) delete opts.api;

const HELP = `marketing-widgets ${VERSION}

  marketing-widgets list
  marketing-widgets snippet [--ref yoursite.com] [--keywords a,b] [--limit 3]
  marketing-widgets html    [--ref yoursite.com] [--keywords a,b]
  marketing-widgets offers  [--ref yoursite.com] [--keywords a,b] [--json]
`;

switch (args[0]) {
  case 'list':
    for (const w of WIDGETS) console.log(`${w.name.padEnd(12)} <${w.tag}>  sells ${w.sells}`);
    break;
  case 'snippet':
    console.log(embedSnippet(opts));
    break;
  case 'html':
    console.log(await buyADayHtml(opts));
    break;
  case 'offers': {
    const offers = await fetchOffers(opts);
    if (args.includes('--json')) console.log(JSON.stringify(offers, null, 2));
    else if (!offers.length) console.log('No offers right now.');
    else for (const o of offers) console.log(`${o.emoji} ${o.name} door ${o.door} (${o.date})  $${o.price}  ${o.bookUrl}`);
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
