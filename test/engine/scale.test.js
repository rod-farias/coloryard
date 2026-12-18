// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitToGamut, formatHex, inGamut, oklchToRgb, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { contrastRatio } from '../../src/frontend/engine/contrast.js';
import { buildGrays, buildScale, STEPS } from '../../src/frontend/engine/scale.js';

const MODES = ['exact', 'even'];
const hexes = (scale) => scale.steps.map(({ rgb }) => formatHex(rgb));
const at = (scale, step) => parseHex(formatHex(scale.steps.find((s) => s.step === step).rgb));
function* manyColors() {
  for (let i = 0; i < 1 << 24; i += 9973) yield '#' + i.toString(16).padStart(6, '0');
  yield* ['#000000', '#010101', '#ffffff', '#fefefe', '#ffff00', '#0000ff', '#000080', '#ffd1dc', '#f9f7f7'];
}

test('every scale has all the steps, displayable and always darker', () => {
  for (const hex of manyColors()) for (const mode of MODES) {
    const { base, steps } = buildScale(parseHex(hex), mode);
    assert.deepEqual(steps.map((s) => s.step), STEPS);
    assert.ok(STEPS.includes(base));
    const lightness = steps.map(({ rgb }) => { assert.ok(inGamut(rgb)); return rgbToOklch(rgb).l; });
    for (let i = 1; i < lightness.length; i++) assert.ok(lightness[i] < lightness[i - 1], `${mode} ${hex} ${STEPS[i]}`);
    assert.equal(new Set(hexes({ steps })).size, STEPS.length, `${mode} ${hex} repeats a color`);
  }
});

test('an exact scale contains the given color at its base step', () => {
  for (const hex of manyColors()) {
    const scale = buildScale(parseHex(hex), 'exact');
    assert.equal(formatHex(at(scale, scale.base)), hex);
  }
});

test('exact is the default', () => {
  const color = parseHex('#00adb5');
  assert.deepEqual(buildScale(color), buildScale(color, 'exact'));
});

test('an even scale gives each step the same lightness in every color', () => {
  const reference = buildScale(parseHex('#808080'), 'even').steps.map(({ rgb }) => rgbToOklch(rgb).l);
  for (const hex of manyColors()) {
    buildScale(parseHex(hex), 'even').steps.forEach(({ rgb }, i) => {
      assert.ok(Math.abs(rgbToOklch(rgb).l - reference[i]) < 1e-4, hex);
    });
  }
});

test('an even scale guarantees readable pairs in every hue', () => {
  const white = parseHex('#ffffff');
  for (let h = 0; h < 360; h += 5) for (const c of [0, 0.04, 0.1, 0.2, 0.4]) {
    const scale = buildScale(oklchToRgb(fitToGamut({ l: 0.63, c, h })), 'even');
    const ratio = (a, b) => contrastRatio(at(scale, a), b === 'white' ? white : at(scale, b));
    for (const [a, b] of [[600, 'white'], [700, 50], [700, 100], [800, 200], [900, 300], [950, 400]]) {
      assert.ok(ratio(a, b) >= 4.5, `${a} on ${b}, hue ${h}, chroma ${c}: ${ratio(a, b)}`);
    }
    assert.ok(ratio(500, 'white') >= 3, `500 on white, hue ${h}`);
  }
});

test('gray and almost gray colors do not become vivid', () => {
  for (const mode of MODES) {
    for (const { rgb } of buildScale(parseHex('#808080'), mode).steps) assert.equal(rgbToOklch(rgb).c, 0);
    for (const { rgb } of buildScale(parseHex('#f9f7f7'), mode).steps) assert.ok(rgbToOklch(rgb).c < 0.02);
  }
});

test('tinted grays stay discreet and follow the hue', () => {
  const steps = buildGrays(parseHex('#00adb5')).steps.map(({ rgb }) => rgbToOklch(rgb));
  for (const { c, h } of steps) {
    assert.ok(c > 0 && c <= 0.0181);
    assert.ok(Math.abs(h - 200.65) < 1);
  }
  for (const { rgb } of buildGrays(parseHex('#808080')).steps) assert.equal(rgbToOklch(rgb).c, 0);
});

test('rejects an unknown mode', () => {
  assert.throws(() => buildScale(parseHex('#ff0000'), 'other'), RangeError);
});
