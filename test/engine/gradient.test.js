// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { DIRECTIONS, gradientCss, gradientSteps, MIXES, mixColors, mixesAlike, suggestEnd } from '../../src/frontend/engine/gradient.js';
import { colorDistance } from '../../src/frontend/engine/vision.js';

const PAIRS = [['#1f4e9e', '#f5b700'], ['#c2185b', '#2e7d32'], ['#ffffff', '#000000'], ['#ffffff', '#1f4e9e'], ['#1f4e9e', '#1f4e9e']];
const hexes = (colors) => colors.map(formatHex);

test('the steps keep both ends, and the way back gives the same colors', () => {
  for (const pair of PAIRS) for (const mix of Object.keys(MIXES)) for (const count of [3, 5, 9]) {
    const [from, to] = pair.map(parseHex), steps = hexes(gradientSteps(from, to, count, mix));
    assert.equal(steps.length, count);
    assert.deepEqual([steps[0], steps.at(-1)], pair);
    assert.ok(steps.every((hex) => /^#[0-9a-f]{6}$/.test(hex)), steps.join());
    assert.deepEqual(hexes(gradientSteps(to, from, count, mix)).reverse(), steps);
  }
});

test('the lightness goes evenly from one to the other', () => {
  for (const pair of PAIRS) for (const mix of Object.keys(MIXES)) {
    const [from, to] = pair.map(parseHex), [a, b] = [from, to].map((rgb) => rgbToOklch(rgb).l);
    for (const k of [.25, .5, .75]) assert.ok(Math.abs(rgbToOklch(mixColors(from, to, k, mix)).l - (a + (b - a) * k)) < 0.005);
  }
});

test('between far hues, the vivid mix keeps the color that the soft one loses', () => {
  const [blue, yellow] = PAIRS[0].map(parseHex), chroma = (mix) => rgbToOklch(mixColors(blue, yellow, .5, mix)).c;
  assert.ok(chroma('soft') < 0.03 && chroma('vivid') > 0.1);
  assert.equal(mixesAlike(blue, yellow), false);
  assert.equal(mixesAlike(blue, parseHex('#00c5b6')), true);
});

test('from a gray, the vivid mix brings no other hue', () => {
  const blue = parseHex('#1f4e9e');
  for (const gray of ['#ffffff', '#808080', '#000000']) {
    const middle = rgbToOklch(mixColors(parseHex(gray), blue, .5, 'vivid'));
    assert.ok(Math.abs(middle.h - rgbToOklch(blue).h) < 3, `${gray} ${middle.h}`);
  }
});

test('the hue takes the shorter side, also across 0', () => {
  const [pink, orange] = ['#c2185b', '#d9622b'].map(parseHex), { h } = rgbToOklch(mixColors(pink, orange, .5, 'vivid'));
  assert.ok(h < 60, String(h));
});

test('in CSS', () => {
  const colors = ['#1f4e9e', '#f5b700'].map(parseHex);
  assert.equal(gradientCss(colors, 'right', 'soft'), 'linear-gradient(to right in oklab, #1f4e9e, #f5b700)');
  assert.equal(gradientCss(colors, 'center', 'vivid'), 'radial-gradient(circle in oklch, #1f4e9e, #f5b700)');
  for (const direction of Object.keys(DIRECTIONS)) assert.doesNotMatch(gradientCss(colors, direction), / in /);
});

test('the suggested end can be told from the color', () => {
  for (const hex of ['#1f4e9e', '#f5b700', '#ffffff', '#000000', '#808080', '#b8e0d2']) {
    const end = suggestEnd(parseHex(hex));
    assert.ok(colorDistance(parseHex(hex), end) > 0.15, `${hex} ${formatHex(end)}`);
  }
});
