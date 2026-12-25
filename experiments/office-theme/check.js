// SPDX-License-Identifier: GPL-3.0-or-later
//
// The used colors, in Node:   node check.js [files]
// Without files, it checks the samples whose colors are known, and shades seen in Office.
import { openAsBlob } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { USED } from './src/frontend/files/expected.js';
import { drawingShade, excelShade } from './src/frontend/shades.js';
import { readUsed } from './src/frontend/used.js';

const smartArt = (hueOff, satOff, lumOff) => drawingShade('#196b24', Object.entries({ hueOff, satOff, lumOff }));
for (const [program, has, want] of [
  ['Excel', excelShade('#c0504d', 0.39997558519241921), '#da9694'],
  // The colors that PowerPoint paints in a colorful SmartArt, from accent 3 to accent 4.
  ['PowerPoint', smartArt(1029291, 6178, 4706), '#198345'], ['PowerPoint', smartArt(2058582, 12356, 9413), '#179d76'],
  ['PowerPoint', smartArt(3087872, 18534, 14119), '#14b8b7'], ['PowerPoint', smartArt(4117163, 24712, 18825), '#0f9ed5'],
]) if (has !== want) { console.log(`WRONG shade of ${program}: ${has}, not ${want}`); process.exitCode = 1; }
const files = process.argv.slice(2), sorted = (weights) => JSON.stringify(Object.entries(weights).sort());
for (const path of files.length ? files : Object.keys(USED).map((name) => fileURLToPath(new URL('src/frontend/files/' + name, import.meta.url)))) {
  const start = performance.now(), { used, cut } = await readUsed(await openAsBlob(path)), ms = (performance.now() - start).toFixed(0);
  const name = basename(path);
  if (files.length) {
    console.log(`${name}: ${ms} ms${cut ? ', not read whole' : ''}`);
    for (const { hex, weight, uses, kinds, from } of used.slice(0, 15)) console.log(`  ${hex} ${weight.toFixed(1)} ${uses} uses, ${kinds.join(' ')}, ${from.join(' ')}`);
    continue;
  }
  const weights = Object.fromEntries(used.map(({ hex, weight }) => [hex, weight])), ok = sorted(weights) === sorted(USED[name]);
  console.log(`${ok ? 'OK' : 'WRONG'} ${name}` + (ok ? '' : `\n  has  ${sorted(weights)}\n  want ${sorted(USED[name])}`));
  if (!ok) process.exitCode = 1;
}
