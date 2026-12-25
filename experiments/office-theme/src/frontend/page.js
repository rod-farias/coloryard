// SPDX-License-Identifier: GPL-3.0-or-later
import { EXPECTED, USED } from './files/expected.js';
import { readTheme } from './theme.js';
import { readUsed } from './used.js';

const report = (line) => globalThis.tiny?.api.call('report', { line });

async function show(name, file, expected) {
  const section = document.createElement('section'), title = document.createElement('div');
  const start = performance.now();
  let line, bad = false;
  try {
    const theme = await readTheme(file), ms = (performance.now() - start).toFixed(0);
    const colors = theme && Object.values(theme.colors);
    const verdict = expected === undefined ? '' : JSON.stringify(colors) === JSON.stringify(expected) ? 'OK ' : (bad = true, 'WRONG ');
    line = theme ? `${verdict}${name}: “${theme.name}”, ${ms} ms, ${theme.path}, background ${theme.map?.bg1 ?? '-'}` : `${verdict}${name}: no theme`;
    for (const color of colors ?? []) {
      const chip = document.createElement('i');
      chip.title = color ?? 'none';
      chip.style.background = color;
      section.append(chip);
    }
    await showUsed(section, name, file, expected !== undefined);
    // The colors of the person's own files stay on the screen.
    if (bad) line += ' ' + JSON.stringify(colors);
  } catch (error) {
    const wanted = expected instanceof Error && expected.message === error.message;
    bad = !wanted;
    line = `${wanted ? 'OK ' : 'FAILED '}${name}: ${error.message}`;
  }
  title.textContent = line;
  title.classList.toggle('bad', bad);
  section.prepend(title);
  document.getElementById('results').append(section);
  if (expected !== undefined) report(line);
}

const SHOWN = 24;
const sorted = (weights) => JSON.stringify(Object.entries(weights).sort());
async function showUsed(section, name, file, sample) {
  const start = performance.now(), { used, cut } = await readUsed(file), ms = (performance.now() - start).toFixed(0);
  const title = document.createElement('div');
  title.textContent = `Used, the most important first: ${used.length} colors, ${ms} ms${cut ? ', the file is too large to read it all' : ''}`;
  if (sample && USED[name]) {
    const right = sorted(Object.fromEntries(used.map(({ hex, weight }) => [hex, weight]))) === sorted(USED[name]);
    title.textContent = `${right ? 'OK' : 'WRONG'} ${name}, used colors: ${used.length}, ${ms} ms`;
    title.classList.toggle('bad', !right);
    report(title.textContent);
  }
  section.append(title);
  for (const { hex, uses, kinds, from } of used.slice(0, SHOWN)) {
    const item = document.createElement('span'), chip = document.createElement('i');
    chip.style.background = hex;
    item.append(chip, hex, document.createElement('br'), `${uses} × ${kinds.join(', ')}`, document.createElement('br'), from.join(', '));
    section.append(item);
  }
}

let support;
try { new DecompressionStream('deflate-raw'); support = 'yes'; } catch (error) { support = `NO (${error.message})`; }
const engine = `DecompressionStream deflate-raw: ${support}. ${navigator.userAgent}`;
document.getElementById('engine').textContent = engine;
report(engine);
for (const [name, expected] of Object.entries(EXPECTED)) {
  await show(name, await (await fetch('files/' + name)).blob(), expected);
}
report('end');

document.getElementById('files').addEventListener('change', async ({ target }) => {
  for (const file of target.files) await show(file.name, file);
});
