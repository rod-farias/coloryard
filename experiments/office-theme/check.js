// SPDX-License-Identifier: GPL-3.0-or-later
//
// The used colors, in Node:   node check.js [files]
// Without files, it checks the samples whose colors are known.
import { openAsBlob } from 'node:fs';
import { USED } from './src/frontend/files/expected.js';
import { readUsed } from './src/frontend/used.js';

const files = process.argv.slice(2), sorted = (weights) => JSON.stringify(Object.entries(weights).sort());
for (const path of files.length ? files : Object.keys(USED).map((name) => new URL('src/frontend/files/' + name, import.meta.url).pathname)) {
  const start = performance.now(), { used, cut } = await readUsed(await openAsBlob(path)), ms = (performance.now() - start).toFixed(0);
  const name = path.split('/').at(-1);
  if (files.length) {
    console.log(`${name}: ${ms} ms${cut ? ', not read whole' : ''}`);
    for (const { hex, weight, uses, kinds, from } of used.slice(0, 15)) console.log(`  ${hex} ${weight.toFixed(1)} ${uses} uses, ${kinds.join(' ')}, ${from.join(' ')}`);
    continue;
  }
  const weights = Object.fromEntries(used.map(({ hex, weight }) => [hex, weight])), ok = sorted(weights) === sorted(USED[name]);
  console.log(`${ok ? 'OK' : 'WRONG'} ${name}` + (ok ? '' : `\n  has  ${sorted(weights)}\n  want ${sorted(USED[name])}`));
  if (!ok) process.exitCode = 1;
}
