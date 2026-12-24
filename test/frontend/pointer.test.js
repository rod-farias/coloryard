// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelAt, positionsAlong } from '../../src/frontend/pointer.js';

test('without scaling, every position is its own pixel', () => {
  for (let i = 0; i < 1920; i++) assert.equal(pixelAt(i, 1920, 1920), i);
});

test('with any scaling it reaches both ends, and stays on the pixels under the pointer', () => {
  for (const [positions, pixels] of [[1024, 1280], [960, 1280], [1280, 1920], [1093, 1366], [960, 1920], [640, 1920]]) {
    const scale = pixels / positions;
    assert.equal(pixelAt(0, positions, pixels), 0);
    assert.equal(pixelAt(positions - 1, positions, pixels), pixels - 1);
    for (let i = 0; i < positions; i++) {
      const pixel = pixelAt(i, positions, pixels);
      assert.ok(pixel < (i + 1) * scale && pixel + 1 > i * scale, `${i} of ${positions} gives ${pixel} of ${pixels}`);
    }
  }
});

test('counts the positions of the pointer, so that the last one gives the last pixel', () => {
  for (const [pixels, scale, positions] of [[1680, 1, 1680], [1680, 1.25, 1344], [1680, 1.5, 1120], [1680, 1.75, 960], [1050, 1.75, 600], [1366, 1.25, 1093], [1920, 3, 640]]) {
    assert.equal(positionsAlong(pixels, scale), positions, `${pixels} at ${scale}`);
    assert.equal(pixelAt(Math.floor((pixels - 1) / scale), positions, pixels), pixels - 1);
  }
});
