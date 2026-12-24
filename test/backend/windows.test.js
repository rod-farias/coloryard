// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focusPage, MAIN_WINDOW, stopFading } from '../../src/backend/windows.js';

// A stand-in for the Windows libraries, with the given windows open.
function libraries(windows, result = 0, active = null) {
  const changed = [], messages = [];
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
    GetForegroundWindow: () => active,
    PostMessageW: (...message) => { messages.push(message); return 1; },
  };
  return { changed, messages, load: async () => ({ dlopen: () => ({ symbols }) }) };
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

// As in tinyjs, two objects for the same window are equal, but not the same.
const pointer = (value) => ({ value, equals: (other) => other.value === value });

test('gives the focus to the page of the active window, and never to one behind another program', async (t) => {
  const { messages, load } = libraries([pointer(1), pointer(2)], 0, pointer(2));
  assert.equal(await focusPage('Coloryard', load), true);
  assert.deepEqual(messages.map(([window, ...rest]) => [window.value, ...rest]), [[2, 7, null, null]]);
  for (const active of [pointer(9), null]) {
    const behind = libraries([pointer(1)], 0, active);
    assert.equal(await focusPage('Coloryard', behind.load), false);
    assert.deepEqual(behind.messages, []);
  }
  t.mock.method(console, 'error', () => {});
  assert.equal(await focusPage('Coloryard', async () => { throw new Error('no library'); }), false);
});
