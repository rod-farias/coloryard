// SPDX-License-Identifier: GPL-3.0-or-later
import { EXPECTED } from './files/expected.js';
import { readTheme } from './theme.js';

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
