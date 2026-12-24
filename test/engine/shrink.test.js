// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shrink } from '../../src/frontend/engine/shrink.js';
import { box, disc, draw } from './drawing.js';

const pixel = ({ data, width }, x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

test('averages the pixels that each new pixel covers', () => {
  const half = shrink(draw(4, 2, '#ffffff', box('#000000', 0, 0, 1, 2)), 2, 1);
  assert.deepEqual(pixel(half, 0, 0), [128, 128, 128, 255]);
  assert.deepEqual(pixel(half, 1, 0), [255, 255, 255, 255]);
  const third = shrink(draw(3, 1, '#ffffff', box('#000000', 0, 0, 1, 1)), 2, 1);
  assert.deepEqual(pixel(third, 0, 0), [85, 85, 85, 255], 'one pixel and half of the next');
});

test('keeps plain areas exact and gives a soft edge where a hard one was', () => {
  const logo = draw(300, 150, '#f7f7f7', box('#1f4e9e', 0, 0, 151, 150), disc('#f5b700', 225, 75, 50));
  const small = shrink(logo, 100, 50);
  assert.deepEqual(pixel(small, 10, 25), [31, 78, 158, 255]);
  assert.deepEqual(pixel(small, 75, 25), [245, 183, 0, 255]);
  assert.deepEqual(pixel(small, 95, 25), [247, 247, 247, 255]);
  const edge = pixel(small, 50, 25);
  assert.ok(edge[0] > 31 && edge[0] < 247, `between both colors: ${edge}`);
});

test('a transparent background does not darken the edges', () => {
  const small = shrink(draw(2, 2, null, box('#f5b700', 0, 0, 1, 2)), 1, 1);
  assert.deepEqual(pixel(small, 0, 0), [245, 183, 0, 128]);
});

test('at the same size it gives the same image', () => {
  const logo = draw(20, 10, '#ffffff', disc('#1f4e9e', 10, 5, 4));
  assert.deepEqual(shrink(logo, 20, 10).data, logo.data);
});
