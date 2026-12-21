// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { CONTRAST, contrastRatio, ensureContrast, contrastLevels, formatRatio } from '../../src/frontend/engine/contrast.js';

const ratio = (a, b) => contrastRatio(parseHex(a), parseHex(b));
const fix = (a, b, r) => { const c = ensureContrast(parseHex(a), parseHex(b), r); return c && formatHex(c); };
const COLORS = ['#000000', '#222831', '#00adb5', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#808080', '#767676', '#f9f7f7', '#ffffff'];

test('known ratios', () => {
  assert.equal(ratio('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(ratio('#ffffff', '#ffffff'), 1);
  assert.equal(ratio('#777777', '#ffffff').toFixed(2), '4.48'); // the classic near miss
  assert.equal(ratio('#767676', '#ffffff').toFixed(2), '4.54');
  assert.equal(ratio('#ff0000', '#ffffff').toFixed(2), '4.00');
  assert.equal(ratio('#ffffff', '#ff0000'), ratio('#ff0000', '#ffffff'));
});

test('ensureContrast leaves a readable color alone', () => {
  const color = parseHex('#222831');
  assert.equal(ensureContrast(color, parseHex('#ffffff')), color);
});

test('ensureContrast finds the closest gray that passes', () => {
  assert.equal(fix('#777777', '#ffffff'), '#767676');
  assert.equal(fix('#aaaaaa', '#ffffff'), '#767676');
});

test('ensureContrast reaches the ratio on the final HEX color and keeps the hue', () => {
  for (const r of [CONTRAST.largeText, CONTRAST.text]) for (const a of COLORS) for (const b of COLORS) {
    const fixed = fix(a, b, r);
    assert.ok(ratio(fixed, b) >= r, `${a} on ${b} gave ${fixed}`);
    const before = rgbToOklch(parseHex(a)), after = rgbToOklch(parseHex(fixed));
    if (before.c < 0.05 || after.c < 0.05) continue; // HEX rounding moves the hue of near grays
    const turn = Math.abs(before.h - after.h);
    assert.ok(Math.min(turn, 360 - turn) < 3, `${a} on ${b} gave ${fixed}`);
  }
});

test('ensureContrast reports when no color is enough', () => {
  assert.equal(fix('#808080', '#808080', CONTRAST.enhancedText), null);
  assert.notEqual(fix('#808080', '#808080', CONTRAST.text), null);
});

test('tells what a pair is good for, and never rounds a ratio up', () => {
  const levels = (a, b) => { const { text, largeText, graphics } = contrastLevels(parseHex(a), parseHex(b)); return [text, largeText, graphics]; };
  assert.deepEqual(levels('#000000', '#ffffff'), ['AAA', 'AAA', true]);
  assert.deepEqual(levels('#767676', '#ffffff'), ['AA', 'AAA', true]);
  assert.deepEqual(levels('#777777', '#ffffff'), [null, 'AA', true]); // 4.478
  assert.deepEqual(levels('#ffff00', '#ffffff'), [null, null, false]);
  assert.deepEqual([21, 4.499, 4.5, 1].map(formatRatio), ['21', '4.49', '4.5', '1']);
});
