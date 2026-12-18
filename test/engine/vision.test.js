// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, inGamut, parseHex } from '../../src/frontend/engine/color.js';
import { closestPair, colorDistance, DEFICIENCIES, simulate } from '../../src/frontend/engine/vision.js';

const palette = (text) => text.split(' ').map(parseHex);
const see = (hex, deficiency) => parseHex(formatHex(simulate(parseHex(hex), deficiency)));

test('grays look the same with every deficiency', () => {
  for (const deficiency of DEFICIENCIES) for (const hex of ['#000000', '#404040', '#808080', '#ffffff']) {
    assert.equal(formatHex(simulate(parseHex(hex), deficiency)), hex);
  }
});

test('simulated colors can be displayed', () => {
  for (const deficiency of DEFICIENCIES) for (let i = 0; i < 1 << 24; i += 9973) {
    assert.ok(inGamut(simulate(parseHex(i.toString(16).padStart(6, '0')), deficiency)));
  }
});

test('each deficiency confuses the expected colors', () => {
  const closer = (a, b, deficiency) =>
    colorDistance(see(a, deficiency), see(b, deficiency)) / colorDistance(parseHex(a), parseHex(b));
  assert.ok(closer('#d62728', '#2ca02c', 'deuteranopia') < 0.2); // red and green
  assert.ok(closer('#d62728', '#2ca02c', 'tritanopia') > 0.9);
  assert.ok(closer('#4477aa', '#228833', 'tritanopia') < 0.25); // blue and green
  assert.ok(closer('#4477aa', '#228833', 'deuteranopia') > 0.8);
});

test('protanopia darkens red', () => {
  assert.ok(see('#ff0000', 'protanopia').r < 0.5);
});

test('rejects an unknown deficiency', () => {
  assert.throws(() => simulate(parseHex('#ff0000'), 'x'), RangeError);
});

test('distance goes from 0 to 1 between black and white', () => {
  assert.equal(colorDistance(parseHex('#123456'), parseHex('#123456')), 0);
  assert.ok(Math.abs(colorDistance(parseHex('#000000'), parseHex('#ffffff')) - 1) < 1e-6);
});

test('accepts palettes made for color-blind people', () => {
  for (const text of [
    'e69f00 56b4e9 009e73 f0e442 0072b2 d55e00 cc79a7', // Okabe-Ito
    '4477aa ee6677 228833 ccbb44 66ccee aa3377', // Paul Tol, bright
    '648fff 785ef0 dc267f fe6100 ffb000', // IBM
  ]) assert.equal(closestPair(palette(text)).distinct, true, text);
});

test('finds the confusing pair in common palettes', () => {
  const office = closestPair(palette('4472c4 ed7d31 a5a5a5 ffc000 5b9bd5 70ad47'));
  assert.deepEqual([office.pair, office.vision, office.distinct], [[1, 5], 'deuteranopia', false]);
  const similar = closestPair(palette('1f77b4 2a7fbc'));
  assert.equal(similar.distinct, false);
});

test('needs two colors to compare', () => {
  assert.equal(closestPair([]), null);
  assert.equal(closestPair(palette('ff0000')), null);
});
