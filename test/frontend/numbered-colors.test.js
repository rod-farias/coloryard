// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenAfter } from '../../src/frontend/numbered-colors.js';

test('removing a color keeps the chosen one, or leaves the place to add another', () => {
  assert.equal(chosenAfter(0, 2, 3), 1); // the same color, now one place before
  assert.equal(chosenAfter(2, 0, 3), 0);
  assert.equal(chosenAfter(1, 1, 3), 2); // it was the chosen one: to add another
  assert.equal(chosenAfter(0, 3, 3), 2); // it was already to add one
  assert.equal(chosenAfter(4, 4, 5), 4);
});
