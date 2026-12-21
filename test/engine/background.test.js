// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findBackground, removeBackground } from '../../src/frontend/engine/background.js';
import { box, disc, draw, noisy } from './drawing.js';

const logo = draw(200, 100, '#f7f7f7', disc('#1f4e9e', 60, 50, 30), disc('#f5b700', 140, 50, 25));
const pixel = ({ data, width }, x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

test('finds a plain background, also with noise or with a line along the edge', () => {
  assert.deepEqual(findBackground(logo), [247, 247, 247]);
  assert.ok(findBackground(noisy(logo, 5)).every((v) => Math.abs(v - 247) <= 5));
  assert.deepEqual(findBackground(draw(200, 100, '#ffffff', disc('#1f4e9e', 100, 50, 30), box('#222831', 197, 0, 200, 100))), [255, 255, 255]);
});

test('finds none in a transparent image, or where the edge is not plain', () => {
  assert.equal(findBackground(draw(200, 100, null, disc('#1f4e9e', 60, 50, 30))), null);
  assert.equal(findBackground(draw(200, 100, '#1f4e9e', box('#f5b700', 0, 0, 70, 100), box('#7b2cbf', 130, 0, 200, 100))), null);
  assert.equal(findBackground(draw(200, 100, '#ffffff', box('#1f4e9e', 5, 5, 195, 95))), null, 'a frame is not a background');
});

test('makes the background transparent and leaves the shapes as they were', () => {
  const before = new Uint8ClampedArray(logo.data), cut = removeBackground(logo, [247, 247, 247]);
  assert.equal(pixel(cut, 2, 2)[3], 0);
  assert.equal(pixel(cut, 100, 50)[3], 0);
  assert.deepEqual(pixel(cut, 60, 50), [31, 78, 158, 255]);
  assert.deepEqual(pixel(cut, 140, 50), [245, 183, 0, 255]);
  assert.deepEqual(logo.data, before);
});

test('contours keep the color of the shape, without a halo of the old background', () => {
  const cut = removeBackground(logo, [247, 247, 247]);
  let soft = 0;
  for (let x = 25; x < 95; x++) for (let y = 15; y < 85; y++) {
    const [r, g, b, a] = pixel(cut, x, y);
    if (a === 0) continue;
    assert.deepEqual([r, g, b], [31, 78, 158], `${x},${y}`);
    if (a < 255) soft++;
    // Over the old background it looks as before.
    pixel(logo, x, y).slice(0, 3).forEach((v, k) => assert.ok(Math.abs([r, g, b][k] * a / 255 + 247 * (1 - a / 255) - v) <= 3));
  }
  assert.ok(soft > 20);
});
