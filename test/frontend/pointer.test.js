// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelAt } from '../../src/frontend/pointer.js';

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
