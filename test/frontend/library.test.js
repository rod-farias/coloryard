// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UNADJUSTED } from '../../src/frontend/engine/adjust.js';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { parsePalette } from '../../src/frontend/engine/palette.js';
import { exportPptx } from '../../src/frontend/engine/pptx.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { computeResult, createPalette, darkOf, formatLibrary, parseLibrary } from '../../src/frontend/library.js';
import { chooseParts } from '../../src/frontend/engine/system.js';
import en from '../../src/frontend/locales/en.js';

const ADJUSTED = { ...UNADJUSTED, primary: parseHex('#8a1f5c'), warmth: -0.35 };
// More colors of a file, which the faithful proposals keep.
const FOUND = { series: parsePalette('#7b2cbf #ff9f1c'), error: parseHex('#c1121f') };
const palettes = ['#1f4e9e', '#222831 #393e46 #00adb5 #eeeeee', '#808080', '#0b6e4f #f2a541 #7b2cbf'].flatMap((text) => {
  const start = parsePalette(text);
  return buildProposals(start, { parts: chooseParts(start, 0) }, FOUND).flatMap((base) => [UNADJUSTED, ADJUSTED].map((adjustments) => createPalette({ name: `${text} ${base.id}`, start, base, adjustments })));
});
const hexes = ({ roles, charts }) => [...Object.entries(roles).map(([role, rgb]) => role + formatHex(rgb)), ...charts.map(formatHex)];
const quietly = (t) => t.mock.method(console, 'error', () => {});

test('palettes read from the file export to PowerPoint as when they were made', () => {
  const { palettes: read } = parseLibrary(formatLibrary(palettes));
  const file = ({ result, name }) => exportPptx(result, { name, t: en, date: new Date(2026, 11, 24) });
  read.forEach((palette, i) => assert.deepEqual(file(palette), file(palettes[i]), palette.name));
});

test('palettes come back from the file just as they were, and can still be adjusted', () => {
  const { palettes: read, complete } = parseLibrary(formatLibrary(palettes));
  assert.equal(complete, true);
  assert.equal(read.length, palettes.length);
  read.forEach((palette, i) => {
    const original = palettes[i];
    for (const key of ['id', 'name', 'created', 'modified', 'start', 'adjustments']) assert.deepEqual(palette[key], original[key], key);
    assert.deepEqual(hexes(palette.result), hexes(original.result));
    for (const adjustments of [UNADJUSTED, ADJUSTED, { ...UNADJUSTED, vividness: 0.5 }]) {
      assert.deepEqual(hexes(computeResult(palette.base, adjustments)), hexes(computeResult(original.base, adjustments)), original.name);
    }
  });
  assert.equal(formatLibrary(read), formatLibrary(palettes));
});

test('every palette has its own id', () => {
  assert.equal(new Set(palettes.map(({ id }) => id)).size, palettes.length);
});

test('a saved palette keeps its colors even if the engine would now give others', () => {
  const file = JSON.parse(formatLibrary([palettes[0]]));
  file.palettes[0].result.roles.accent = '#123456';
  assert.equal(formatHex(parseLibrary(JSON.stringify(file)).palettes[0].result.roles.accent), '#123456');
});

test('the dark version is saved, and worked out when it is missing or damaged', () => {
  const [palette] = palettes, dark = hexes(darkOf(palette.result));
  const read = (change) => {
    const file = JSON.parse(formatLibrary([palette]));
    change(file.palettes[0].result);
    const { palettes: [found], complete } = parseLibrary(JSON.stringify(file));
    assert.equal(complete, true);
    return found.result;
  };
  assert.deepEqual(hexes(darkOf(read(() => {}))), dark);
  assert.equal(formatHex(darkOf(read((result) => { result.dark.roles.accent = '#123456'; })).roles.accent), '#123456');
  for (const change of [
    (result) => { delete result.dark; }, (result) => { result.dark.roles.text = '#12'; },
    (result) => { delete result.dark.roles.link; }, (result) => { result.dark.charts.pop(); }, (result) => { result.dark = 'none'; },
  ]) assert.deepEqual(hexes(darkOf(read(change))), dark, String(change));
  // After an adjustment, the dark version is that of the new colors.
  const adjusted = computeResult(palette.base, ADJUSTED);
  assert.notDeepEqual(hexes(darkOf(adjusted)), dark);
});

test('without a file, the library is empty and complete', () => {
  assert.deepEqual(parseLibrary(null), { palettes: [], complete: true });
});

test('what cannot be understood is reported, and the rest is kept', (t) => {
  quietly(t);
  const text = formatLibrary(palettes.slice(0, 3));
  const damage = (change) => { const file = JSON.parse(text); change(file); return parseLibrary(JSON.stringify(file)); };
  for (const broken of ['', 'nonsense', '{}', text.slice(0, 500)]) assert.deepEqual(parseLibrary(broken), { palettes: [], complete: false });
  for (const change of [
    (file) => { delete file.palettes[1].name; }, (file) => { file.palettes[1].base.palette = ['#12']; },
    (file) => { delete file.palettes[1].result.roles.text; }, (file) => { file.palettes[1] = null; },
    (file) => { file.palettes[1].start = ['blue']; }, (file) => { file.palettes[1].modified = 'yesterday'; },
  ]) {
    const { palettes: read, complete } = damage(change);
    assert.deepEqual([read.length, complete], [2, false], String(change));
  }
  const newer = damage((file) => { file.version = 2; });
  assert.deepEqual([newer.palettes.length, newer.complete], [3, false]);
});
