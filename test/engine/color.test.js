// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as color from '../../src/frontend/engine/color.js';

// Reference values computed with culori, an independent library.
//   hex        OKLCH l, c, h               HSL h, s, l
const REFERENCE = [
  ['#ffffff', 1.00000, 0.00000, 0.000, 0.000, 0.00000, 1.00000],
  ['#000000', 0.00000, 0.00000, 0.000, 0.000, 0.00000, 0.00000],
  ['#808080', 0.59987, 0.00000, 0.000, 0.000, 0.00000, 0.50196],
  ['#ff0000', 0.62796, 0.25768, 29.234, 0.000, 1.00000, 0.50000],
  ['#00ff00', 0.86644, 0.29483, 142.495, 120.000, 1.00000, 0.50000],
  ['#0000ff', 0.45201, 0.31321, 264.052, 240.000, 1.00000, 0.50000],
  ['#ffff00', 0.96798, 0.21101, 109.769, 60.000, 1.00000, 0.50000],
  ['#00ffff', 0.90540, 0.15455, 194.769, 180.000, 1.00000, 0.50000],
  ['#ff00ff', 0.70167, 0.32249, 328.363, 300.000, 1.00000, 0.50000],
  ['#222831', 0.27489, 0.01881, 258.366, 216.000, 0.18072, 0.16275],
  ['#00adb5', 0.67986, 0.11559, 200.651, 182.652, 1.00000, 0.35490],
  ['#663399', 0.44027, 0.16030, 303.373, 270.000, 0.50000, 0.40000],
];
const near = (actual, expected, tolerance, what) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not ${expected}`);

// Evenly spread sample of every HEX color, plus all the grays.
function* sampleHex() {
  for (let i = 0; i < 1 << 24; i += 257) yield '#' + i.toString(16).padStart(6, '0');
  for (let i = 0; i < 256; i++) yield '#' + i.toString(16).padStart(2, '0').repeat(3);
}

test('matches the reference values', () => {
  for (const [hex, l, c, h, hslH, hslS, hslL] of REFERENCE) {
    const rgb = color.parseHex(hex), oklch = color.rgbToOklch(rgb), hsl = color.rgbToHsl(rgb);
    near(oklch.l, l, 1e-5, hex + ' oklch l');
    near(oklch.c, c, 1e-5, hex + ' oklch c');
    near(oklch.h, h, 2e-3, hex + ' oklch h');
    near(hsl.h, hslH, 1e-3, hex + ' hsl h');
    near(hsl.s, hslS, 1e-5, hex + ' hsl s');
    near(hsl.l, hslL, 1e-5, hex + ' hsl l');
  }
});

test('every format returns the same HEX color', () => {
  for (const hex of sampleHex()) {
    const rgb = color.parseHex(hex), oklch = color.rgbToOklch(rgb), hsl = color.rgbToHsl(rgb);
    assert.equal(color.formatHex(color.oklchToRgb(oklch)), hex);
    assert.equal(color.formatHex(color.hslToRgb(hsl)), hex);
    for (const text of [color.formatRgb(rgb), color.formatHsl(hsl), color.formatOklch(oklch)]) {
      assert.equal(color.formatHex(color.parseColor(text)), hex, text);
    }
  }
});

test('grays have no chroma and no hue', () => {
  for (let i = 0; i < 256; i++) {
    const { c, h } = color.rgbToOklch({ r: i / 255, g: i / 255, b: i / 255 });
    assert.deepEqual([c, h], [0, 0]);
  }
});

test('fitToGamut keeps lightness and hue and gives a displayable color', () => {
  for (let l = 0.05; l < 1; l += 0.05) for (let h = 0; h < 360; h += 5) {
    const fitted = color.fitToGamut({ l, c: 0.4, h });
    assert.equal(fitted.l, l);
    assert.equal(fitted.h, h);
    assert.ok(fitted.c > 0 && fitted.c < 0.4);
    assert.ok(color.inGamut(color.oklchToRgb(fitted)));
    assert.ok(!color.inGamut(color.oklchToRgb({ ...fitted, c: fitted.c + 0.001 })), 'lost too much chroma');
  }
});

test('fitToGamut leaves displayable colors alone', () => {
  for (const hex of sampleHex()) {
    const oklch = color.rgbToOklch(color.parseHex(hex));
    if (oklch.l > 0 && oklch.l < 1) assert.deepEqual(color.fitToGamut(oklch), oklch, hex);
  }
});

test('fitToGamut turns the lightness extremes into black and white', () => {
  assert.deepEqual(color.fitToGamut({ l: -0.1, c: 0.2, h: 40 }), { l: 0, c: 0, h: 0 });
  assert.deepEqual(color.fitToGamut({ l: 1.2, c: 0.2, h: 40 }), { l: 1, c: 0, h: 0 });
});

test('reads the usual ways of writing a color', () => {
  const same = {
    '#ff0000': ['#F00', 'ff0000', ' #ff0000 ', 'rgb(255, 0, 0)', 'rgb(255 0 0)', 'RGB(100% 0% 0%)',
      'rgb(300, -5, 0)', 'hsl(0, 100%, 50%)', 'hsl(360deg 100 50)', 'hsl(-360 100% 50%)',
      'oklch(0.62796 0.25768 29.23)', 'oklch(62.796% 0.25768 29.23deg)'],
    '#ffffff': ['#fff', 'hsl(0 0% 100%)', 'oklch(1 0 0)', 'oklch(100% 0 0)'],
  };
  for (const [hex, texts] of Object.entries(same)) {
    for (const text of texts) assert.equal(color.formatHex(color.parseColor(text)), hex, text);
  }
});

test('rejects what is not an opaque color', () => {
  const invalid = ['', '#', '#ff', '#ff00', '#ff0000ff', '#gg0000', 'red', 'rgb()', 'rgb(1, 2)', 'rgb(1,,2)',
    'rgb(1 2 3 4)', 'rgb(1 2 3 / 50%)', 'rgba(1, 2, 3, 0.5)', 'rgb(1deg 2 3)', 'hsl(10% 50% 50%)',
    'hsl(a b c)', 'oklch(0.5 0.1)', 'lab(1 2 3)', 'rgb(1 2 3) x'];
  for (const text of invalid) assert.equal(color.parseColor(text), null, text);
});

test('writes compact text without odd values', () => {
  const red = color.parseHex('#ff0000');
  assert.equal(color.formatRgb(red), 'rgb(255 0 0)');
  assert.equal(color.formatHsl(color.rgbToHsl(red)), 'hsl(0 100% 50%)');
  assert.equal(color.formatOklch(color.rgbToOklch(red)), 'oklch(0.62796 0.25768 29.23)');
  assert.equal(color.formatHsl({ h: 359.99, s: 0.5, l: 0.5 }), 'hsl(0 50% 50%)');
  assert.equal(color.formatOklch({ l: 0.5, c: 0.1, h: 359.999 }), 'oklch(0.5 0.1 0)');
  assert.equal(color.formatHex({ r: 1.2, g: -0.3, b: 0.5 }), '#ff0080');
});

test('HSV comes back to the same color', () => {
  assert.deepEqual(color.rgbToHsv(color.parseHex('#ff0000')), { h: 0, s: 1, v: 1 });
  assert.deepEqual(color.rgbToHsv(color.parseHex('#000000')), { h: 0, s: 0, v: 0 });
  assert.equal(color.formatHex(color.hsvToRgb({ h: 120, s: 1, v: 0.5 })), '#008000');
  for (let i = 0; i < 3000; i++) {
    const hex = '#' + (i * 5591.3 & 0xffffff).toString(16).padStart(6, '0');
    assert.equal(color.formatHex(color.hsvToRgb(color.rgbToHsv(color.parseHex(hex)))), hex);
  }
});
