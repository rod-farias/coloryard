// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildChartColors } from '../../src/frontend/engine/charts.js';
import { formatHex, inGamut, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { contrastRatio } from '../../src/frontend/engine/contrast.js';
import { buildSystem, chooseParts } from '../../src/frontend/engine/system.js';
import { closestPair, colorDistance } from '../../src/frontend/engine/vision.js';

const palette = (text) => text.split(' ').map(parseHex);
const final = (rgb) => parseHex(formatHex(rgb)); // what people end up with
const hex = (system, role) => formatHex(system.roles[role]);

const PALETTES = [
  '1b2a41 3d6b8e c9d3dc f4f6f8', '7f2c1d d9622b f2b84b fff6e6', 'b8e0d2 eac4d5 95b8d1 fdfaf5',
  '14121f 5b3fd6 19c2a0 e8e6f5', '1f4e9e', 'f5b700', '2b2b2b 8a8a8a f2f2f2',
  '000000', 'ffffff', 'ffff00', '0000ff', 'ff0000 00ff00 0000ff ffff00 ff00ff', '808080 808080',
];
// Arbitrary palettes of one to five colors, always the same ones.
let seed = 3;
const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8;
for (let i = 0; i < 60; i++) {
  PALETTES.push(Array.from({ length: 1 + i % 5 }, () => next().toString(16).padStart(6, '0')).join(' '));
}
const SYSTEMS = PALETTES.flatMap((text) => ['exact', 'even'].map((scale) => [`${text} (${scale})`, buildSystem(palette(text), { scale })]));
// With more colors of a file, as a style sheet gives them: any colors, also pale or
// dark ones, for the chart series and the states.
const color = () => parseHex(next().toString(16).padStart(6, '0'));
for (let i = 0; i < 40; i++) {
  const found = { series: Array.from({ length: i % 7 }, color), ...(i % 2 && { success: color(), warning: color() }), ...(i % 3 && { error: color() }) };
  const text = PALETTES[i % PALETTES.length], scale = i % 4 ? 'exact' : 'even';
  SYSTEMS.push([`${text} with ${JSON.stringify(found, (key, value) => (value?.r === undefined ? value : formatHex(value)))}`, buildSystem(palette(text), { scale, found })]);
}

// [text, its background, minimum ratio]
const READABLE = [
  ['text', 'background', 7], ['text', 'surface', 7],
  ['textMuted', 'background', 4.5], ['textMuted', 'surface', 4.5],
  ['link', 'background', 4.5], ['link', 'surface', 4.5],
  ['borderStrong', 'background', 3], ['borderStrong', 'surface', 3],
  ...['Primary', 'Accent', 'Success', 'Warning', 'Error'].flatMap((name) => [
    [`on${name}Fill`, name.toLowerCase() + 'Fill', 4.5], [`on${name}Soft`, name.toLowerCase() + 'Soft', 4.5],
  ]),
];

test('every text reads on its background, for any palette', () => {
  for (const [name, { roles }] of SYSTEMS) for (const [front, back, minimum] of READABLE) {
    const ratio = contrastRatio(final(roles[front]), final(roles[back]));
    assert.ok(ratio >= minimum, `${name}: ${front} on ${back} is ${ratio}`);
  }
});

test('every role can be displayed', () => {
  for (const [name, { roles }] of SYSTEMS) for (const [role, rgb] of Object.entries(roles)) {
    assert.ok(inGamut(rgb), `${name}: ${role}`);
  }
});

test('the six chart colors stand out and are told apart, for any palette', () => {
  for (const [name, { roles, charts }] of SYSTEMS) {
    const colors = charts.map(final), worst = closestPair(colors);
    assert.equal(colors.length, 6);
    assert.ok(worst.distinct, `${name}: ${charts.map(formatHex)} ${worst.vision} ${worst.margin}`);
    for (const rgb of colors) assert.ok(contrastRatio(rgb, final(roles.surface)) >= 3, name);
  }
});

test('roles go to the suitable colors, whatever their order', () => {
  const colors = ['#1b2a41', '#3d6b8e', '#c9d3dc', '#f4f6f8'];
  for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [2, 0, 3, 1]]) {
    const system = buildSystem(order.map((i) => parseHex(colors[i])));
    assert.equal(hex(system, 'primary'), '#3d6b8e');
    assert.equal(hex(system, 'background'), '#f4f6f8');
    assert.equal(hex(system, 'text'), '#1b2a41');
    assert.deepEqual(system.source, { primary: order.indexOf(1), accent: null, background: order.indexOf(3), text: order.indexOf(0) });
  }
});

test('a second vivid color becomes the accent', () => {
  const system = buildSystem(palette('14121f 5b3fd6 19c2a0 e8e6f5'));
  assert.deepEqual([hex(system, 'primary'), hex(system, 'accent')], ['#5b3fd6', '#19c2a0']);
});

test('exact keeps the primary color untouched', () => {
  for (const text of ['1f4e9e', 'f5b700', 'ffff00']) {
    assert.equal(hex(buildSystem(palette(text)), 'primary'), '#' + text);
  }
});

test('vivid medium fills carry a white label, and light ones a dark label', () => {
  for (const text of ['d9622b', '2e8b57', '4a90e2']) {
    const system = buildSystem(palette(text));
    assert.equal(hex(system, 'primary'), '#' + text);
    assert.equal(hex(system, 'onPrimaryFill'), '#ffffff');
    assert.ok(rgbToOklch(system.roles.primary).l - rgbToOklch(system.roles.primaryFill).l <= 0.08);
  }
  for (const text of ['f5b700', '95b8d1']) {
    const system = buildSystem(palette(text));
    assert.equal(hex(system, 'primaryFill'), '#' + text);
    assert.notEqual(hex(system, 'onPrimaryFill'), '#ffffff');
  }
});

test('soft status backgrounds are seen on the page, on cards and on a selected row', () => {
  for (const [name, { roles }] of SYSTEMS) for (const status of ['success', 'warning', 'error']) {
    for (const ground of ['background', 'surface', 'primarySoft']) {
      const distance = colorDistance(roles[status + 'Soft'], roles[ground]);
      assert.ok(distance >= 0.05, `${name}: ${status} on ${ground} is ${distance}`);
    }
  }
});

test('chart colors start with the palette, darkened when too pale', () => {
  const white = parseHex('#ffffff');
  assert.equal(formatHex(buildChartColors(palette('1f4e9e'), white)[0]), '#1f4e9e');
  const [pale] = buildChartColors(palette('f5b700'), white);
  assert.notEqual(formatHex(pale), '#f5b700');
  assert.ok(contrastRatio(pale, white) >= 3);
});

test('pastel palettes get lively chart colors, and muted ones stay muted', () => {
  const white = parseHex('#ffffff');
  const averageChroma = (text) => buildChartColors(palette(text), white)
    .reduce((sum, rgb) => sum + rgbToOklch(rgb).c, 0) / 6;
  for (const text of ['95b8d1 eac4d5 b8e0d2', 'ffd6a5 caffbf a0c4ff ffc6ff', 'f7cad0 cdb4db bde0fe']) {
    assert.ok(averageChroma(text) > 0.115, text);
  }
  assert.ok(averageChroma('3d6b8e') < 0.1);
});

test('more colors of a file go to the states and charts, kept as they are', () => {
  const found = { success: parseHex('#2a9d8f'), warning: parseHex('#e9c46a'), error: parseHex('#c1121f'), series: palette('7b2cbf 3a86ff') };
  const system = buildSystem(palette('1d3557 e63946'), { found });
  assert.deepEqual(['success', 'warning', 'error'].map((role) => hex(system, role)), ['#2a9d8f', '#e9c46a', '#c1121f']);
  const charts = system.charts.map(formatHex);
  for (const color of ['#7b2cbf', '#3a86ff']) assert.ok(charts.includes(color), `${color} in ${charts}`);
  // Without them, the states are computed.
  assert.notEqual(hex(buildSystem(palette('1d3557 e63946')), 'success'), '#2a9d8f');
});

test('a palette has one to five colors', () => {
  assert.throws(() => buildSystem([]), RangeError);
  assert.throws(() => buildSystem(palette('000000 111111 222222 333333 444444 555555')), RangeError);
});

test('a given color leads, unless it is a gray or as light as a highlight', () => {
  const primary = (text, lead) => chooseParts(palette(text), lead).primary;
  assert.equal(primary('0b6e4f 7b2cbf'), 1);
  assert.equal(primary('0b6e4f 7b2cbf', 0), 0);
  assert.equal(primary('ffcc00 7b2cbf', 0), 0, 'a yellow brand');
  for (const light of ['ffff00', 'ffff66', 'fbe54e']) assert.equal(primary(`${light} 7b2cbf`, 0), 1, light);
  assert.equal(primary('808080 7b2cbf', 0), 1);
  assert.equal(primary('ffff00 fff6e6', 0), 0, 'the only vivid color');
});
