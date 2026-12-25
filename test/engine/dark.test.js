// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { contrastRatio } from '../../src/frontend/engine/contrast.js';
import { buildDark } from '../../src/frontend/engine/dark.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import { closestPair, colorDistance } from '../../src/frontend/engine/vision.js';

const palette = (text) => text.split(' ').map(parseHex);
const FAMILIES = ['primary', 'accent', 'success', 'warning', 'error'];
const suffix = (name) => name[0].toUpperCase() + name.slice(1);

const PALETTES = [
  '1b2a41 3d6b8e c9d3dc f4f6f8', '7f2c1d d9622b f2b84b fff6e6', 'b8e0d2 eac4d5 95b8d1 fdfaf5', '14121f 5b3fd6 19c2a0 e8e6f5',
  '1f4e9e', 'f5b700', '2b2b2b 8a8a8a f2f2f2', '000000', 'ffffff', 'ffff00', '0000ff', 'ff0000 00ff00 0000ff ffff00 ff00ff',
];
let seed = 11; // arbitrary palettes, always the same ones
const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8;
for (let i = 0; i < 20; i++) PALETTES.push(Array.from({ length: 1 + i % 5 }, () => next().toString(16).padStart(6, '0')).join(' '));
const CASES = PALETTES.flatMap((text) => buildProposals(palette(text)).map(({ id, system }) => [`${text} (${id})`, system, buildDark(system)]));

test('the dark version has the same roles and as many series, all as exact HEX colors', () => {
  for (const [name, light, dark] of CASES) {
    assert.deepEqual(Object.keys(dark.roles).sort(), Object.keys(light.roles).sort(), name);
    assert.equal(dark.charts.length, light.charts.length);
    for (const [role, rgb] of [...Object.entries(dark.roles), ...dark.charts.entries()]) assert.deepEqual(rgb, parseHex(formatHex(rgb)), `${name} ${role}`);
  }
});

test('it is dark, and every text reads on its background', () => {
  const pairs = [['text', 7], ['textMuted', 4.5], ['link', 4.5], ['borderStrong', 3], ...FAMILIES.map((family) => [family, 3])]
    .flatMap(([role, ratio]) => ['background', 'surface'].map((ground) => [role, ground, ratio]));
  for (const family of FAMILIES) pairs.push([`on${suffix(family)}Fill`, family + 'Fill', 4.5], [`on${suffix(family)}Soft`, family + 'Soft', 4.5]);
  for (const [name, , { roles }] of CASES) {
    assert.ok(rgbToOklch(roles.surface).l < 0.36 && rgbToOklch(roles.background).l < rgbToOklch(roles.surface).l, name);
    for (const [text, ground, ratio] of pairs) assert.ok(contrastRatio(roles[text], roles[ground]) >= ratio, `${name}: ${text} on ${ground}`);
  }
});

test('soft status backgrounds are seen on the page, on cards and on a selected row', () => {
  for (const [name, , { roles }] of CASES) for (const status of ['success', 'warning', 'error']) for (const ground of ['background', 'surface', 'primarySoft']) {
    assert.ok(colorDistance(roles[status + 'Soft'], roles[ground]) >= 0.05, `${name}: ${status} on ${ground}`);
  }
});

test('chart series are seen, told apart and keep their hue', () => {
  for (const [name, light, { roles, charts }] of CASES) {
    assert.ok(closestPair(charts).distinct, name);
    charts.forEach((rgb, i) => {
      assert.ok(contrastRatio(rgb, roles.surface) >= 3, `${name}: ${i + 1}`);
      const from = rgbToOklch(light.charts[i]), to = rgbToOklch(rgb), turn = Math.abs(((to.h - from.h + 540) % 360) - 180);
      assert.ok(from.c < 0.04 || turn <= 26, `${name}: ${i + 1} turns ${turn}`);
    });
  }
});

test('colors that are seen in the dark stay as they are, and darker ones become lighter', () => {
  const light = buildSystem(palette('1f4e9e f5b700')), { roles } = buildDark(light);
  assert.equal(formatHex(roles.accentFill), '#f5b700');
  assert.ok(rgbToOklch(roles.primary).l > rgbToOklch(light.roles.primary).l);
});

test('a dark text of the palette becomes the background, and only the final colors are needed', () => {
  for (const text of ['14121f 5b3fd6 19c2a0 e8e6f5', '1b2a41 3d6b8e c9d3dc f4f6f8']) {
    const light = buildSystem(palette(text)), dark = buildDark(light);
    assert.equal(formatHex(dark.roles.background), '#' + text.slice(0, 6));
    assert.deepEqual(buildDark({ roles: light.roles, charts: light.charts }), dark);
  }
});
