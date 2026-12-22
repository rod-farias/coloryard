// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRecent, parseRecent } from '../../src/frontend/recent.js';

test('the last color goes first, without repeating any', () => {
  assert.deepEqual(addRecent(['#111111', '#222222'], '#222222'), ['#222222', '#111111']);
  let recent = [];
  for (let i = 10; i < 40; i++) recent = addRecent(recent, `#0000${i}`);
  assert.equal(recent.length, 30);
  assert.equal(recent[0], '#000039');
});

test('what cannot be read is left out', () => {
  assert.deepEqual(parseRecent(null), []);
  assert.deepEqual(parseRecent('#111111 url(x) #22 #333333'), ['#111111', '#333333']);
});
