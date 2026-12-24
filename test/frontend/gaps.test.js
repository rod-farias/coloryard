// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillGaps } from '../../src/frontend/gaps.js';

const RED = [255, 0, 0, 255], BLUE = [0, 0, 255, 255], BLACK = [0, 0, 0, 255], NONE = [0, 0, 0, 0];
const pixels = (...list) => new Uint8ClampedArray(list.flat());

test('a gap at the end of the screen takes the color above, also over several rows', () => {
  const data = pixels(RED, BLUE, BLACK, NONE, NONE, NONE);
  assert.equal(fillGaps(data, 2), true);
  assert.deepEqual(data, pixels(RED, BLUE, BLACK, BLUE, BLACK, BLUE));
});

test('a complete image stays as it is, with its true blacks', () => {
  const data = pixels(RED, BLUE, BLACK, RED);
  assert.equal(fillGaps(data, 2), false);
  assert.deepEqual(data, pixels(RED, BLUE, BLACK, RED));
});

test('without a color above, there is nothing to fill with', () => {
  const data = pixels(NONE, RED, NONE, NONE);
  fillGaps(data, 2);
  assert.deepEqual(data, pixels(NONE, RED, NONE, RED));
});
