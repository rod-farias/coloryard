// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHistory } from '../../src/frontend/history.js';

test('undoes and redoes, and a new change discards what was undone', () => {
  const history = createHistory('a');
  history.undo();
  assert.deepEqual([history.now, history.canUndo, history.canRedo], ['a', false, false]);
  history.set('b');
  history.set('c');
  history.undo();
  assert.deepEqual([history.now, history.canRedo], ['b', true]);
  history.redo();
  assert.equal(history.now, 'c');
  history.undo();
  history.set('d');
  assert.equal(history.canRedo, false);
  history.undo();
  assert.equal(history.now, 'b');
});

test('a drag is undone in one go, and two drags separately', () => {
  const history = createHistory(0);
  for (const value of [1, 2, 3]) history.set(value, 'warmth');
  history.endGroup();
  for (const value of [4, 5]) history.set(value, 'warmth');
  history.set(6, 'vividness');
  const seen = [];
  while (history.canUndo) { history.undo(); seen.push(history.now); }
  assert.deepEqual(seen, [5, 3, 0]);
});

test('tells whether a drag is under way', () => {
  const history = createHistory(0);
  assert.equal(history.grouping, false);
  history.set(1, 'drag');
  assert.equal(history.grouping, true);
  history.endGroup();
  assert.equal(history.grouping, false);
  history.set(2, 'drag');
  history.undo();
  assert.equal(history.grouping, false);
  history.set(3);
  assert.equal(history.grouping, false);
});

test('goes back to a mark as if nothing had happened since', () => {
  const history = createHistory('a');
  history.set('b');
  history.undo();
  const mark = history.mark();
  history.set('c', 'drag');
  history.set('d', 'drag');
  history.endGroup();
  history.set('e');
  history.back(mark);
  assert.deepEqual([history.now, history.canUndo, history.canRedo], ['a', false, true]);
  history.redo();
  assert.equal(history.now, 'b');
});
