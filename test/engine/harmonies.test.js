// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, inGamut, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { HARMONIES, harmony } from '../../src/frontend/engine/harmonies.js';

test('each harmony turns the hue and keeps the lightness', () => {
  for (const hex of ['#1f4e9e', '#c03030', '#f5b700', '#2e8b57', '#4a2110']) for (const [name, turns] of Object.entries(HARMONIES)) {
    const base = parseHex(hex), from = rgbToOklch(base), [first, ...others] = harmony(base, name);
    assert.equal(first, base);
    assert.equal(others.length, turns.length);
    others.forEach((rgb, i) => {
      const to = rgbToOklch(rgb), off = ((to.h - from.h - turns[i]) % 360 + 540) % 360 - 180;
      assert.ok(inGamut(rgb));
      assert.ok(Math.abs(to.l - from.l) < 0.005 && Math.abs(off) < 4 && to.c < from.c + 0.005, `${hex} ${name} ${formatHex(rgb)} ${off}`);
    });
  }
});

test('a gray has no harmonies', () => {
  for (const hex of ['#000000', '#808080', '#ffffff']) assert.equal(harmony(parseHex(hex), 'triad'), null);
});

test('the brighter ones keep the hue and are at least as vivid', () => {
  for (const hex of ['#1f4e9e', '#c03030', '#4a2110']) for (const [name, turns] of Object.entries(HARMONIES)) {
    const base = parseHex(hex), from = rgbToOklch(base), usual = harmony(base, name), [first, ...others] = harmony(base, name, { vivid: true });
    assert.equal(first, base);
    others.forEach((rgb, i) => {
      const to = rgbToOklch(rgb), off = ((to.h - from.h - turns[i]) % 360 + 540) % 360 - 180;
      assert.ok(Math.abs(off) < 3 && to.c > rgbToOklch(usual[i + 1]).c - 0.002, `${hex} ${name} ${formatHex(rgb)} ${off}`);
    });
  }
});
