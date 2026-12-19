// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAIN_WINDOW, stopFading } from '../../src/backend/windows.js';

// A stand-in for the Windows libraries, with the given windows open.
function libraries(windows, result = 0) {
  const changed = [];
  const text = (bytes) => new TextDecoder('utf-16le').decode(bytes);
  const symbols = {
    FindWindowExW(parent, after, kind, title) {
      assert.deepEqual([parent, text(kind), text(title)], [null, 'webview\0', 'Coloryard\0']);
      return windows[windows.indexOf(after) + 1] ?? null;
    },
    DwmSetWindowAttribute(window, attribute, value, size) {
      changed.push([window, attribute, ...value, size]);
      return result;
    },
  };
  return { changed, load: async () => ({ dlopen: () => ({ symbols }) }) };
}

test('stops the fading of every window of the app', async () => {
  const { changed, load } = libraries(['a', 'b']);
  assert.equal(await stopFading(MAIN_WINDOW, 'Coloryard', load), true);
  assert.deepEqual(changed, [['a', 3, 1, 0, 0, 0, 4], ['b', 3, 1, 0, 0, 0, 4]]);
});

test('says when it could not', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.equal(await stopFading(MAIN_WINDOW, 'Coloryard', libraries([]).load), false);
  assert.equal(await stopFading(MAIN_WINDOW, 'Coloryard', libraries(['a'], -2147024891).load), false);
  assert.equal(await stopFading(MAIN_WINDOW, 'Coloryard', async () => { throw new Error('no library'); }), false);
});
