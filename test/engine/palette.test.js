// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { averageColor, formatPalette, parsePalette } from '../../src/frontend/engine/palette.js';

const read = (text) => { const colors = parsePalette(text); return colors && formatPalette(colors); };

test('reads one or several codes, however they are separated', () => {
  assert.equal(read('#1F4E9E'), '#1f4e9e');
  for (const text of ['#1f4e9e #f5b700', '1f4e9e,f5b700', ' #1f4e9e;\n#f5b700 ', '#1f4e9e, #f5b700,']) {
    assert.equal(read(text), '#1f4e9e #f5b700', text);
  }
  assert.equal(read('rgb(31, 78, 158), hsl(45 100% 48%) #fff'), '#1f4e9e #f5b800 #ffffff');
});

test('reads a Color Hunt link', () => {
  assert.equal(read('https://colorhunt.co/palette/222831393e4600adb5eeeeee'), '#222831 #393e46 #00adb5 #eeeeee');
});

test('rejects anything else', () => {
  for (const text of ['', '  ', 'nocolor', '#1f4e9e nocolor', 'https://colorhunt.co/palettes/new']) assert.equal(read(text), null, text);
});

test('what it writes can be read again', () => {
  const colors = ['#000000', '#1f4e9e', '#ffffff'].map(parseHex);
  assert.deepEqual(parsePalette(formatPalette(colors)), colors);
});

test('averages light, and a flat area keeps its exact color', () => {
  const area = (...hexes) => new Uint8ClampedArray(hexes.flatMap((hex) => {
    const { r, g, b } = parseHex(hex);
    return [r, g, b, 1].map((v) => Math.round(v * 255));
  }));
  for (const hex of ['#000000', '#1f4e9e', '#eee725', '#ffffff']) assert.equal(formatHex(averageColor(area(...Array(25).fill(hex)))), hex);
  assert.equal(formatHex(averageColor(area('#000000', '#ffffff'))), '#bcbcbc');
});
