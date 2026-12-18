// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEyedropper } from '../../src/backend/eyedropper.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A stand-in for tinyjs that writes down what happens.
function setUp({ capture = async () => ({ path: '/shot.png', width: 100, height: 100 }), answer = { hexes: ['#123456'] } } = {}) {
  const log = [];
  const screen = { id: 7, x: 0, y: 0, width: 100, height: 100, scale: 1 };
  let eyedropper;
  globalThis.tjs = { remove: async (path) => { log.push('remove ' + path); } };
  const lens = {
    hide: () => log.push('lens hide'), show: () => log.push('lens show'), setFullscreen: () => {},
    close: () => { log.push('lens close'); setTimeout(() => eyedropper.closed(), 10); },
    // The page loads the image, and the person answers.
    push: async () => { await eyedropper.frozen(); if (answer) eyedropper.done(answer); },
  };
  const app = {
    win: { open: () => { log.push('lens open'); setTimeout(() => eyedropper.loaded(), 5); } },
    window: () => lens, hide: () => log.push('hide'), show: () => log.push('show'),
    mousePosition: async () => ({ x: 5, y: 5, screen }), captureScreen: capture,
    files: { grant: async () => 'grant' },
  };
  eyedropper = createEyedropper(app, { idleMs: 60, hideDelayMs: 1 });
  return { eyedropper, log };
}

test('gives the color, deletes the screenshot before showing it, and returns to the app', async () => {
  const { eyedropper, log } = setUp();
  assert.deepEqual(await eyedropper.pick(), ['#123456']);
  assert.deepEqual(log, ['lens open', 'hide', 'remove /shot.png', 'lens show', 'lens hide', 'show']);
});

test('cancelling gives null', async () => {
  assert.equal(await setUp({ answer: {} }).eyedropper.pick(), null);
});

test('a failed capture is reported and gives the app back', async () => {
  const { eyedropper, log } = setUp({ capture: async () => { throw new Error('no screen'); } });
  await assert.rejects(eyedropper.pick(), /no screen/);
  assert.equal(log.at(-1), 'show');
});

test('the window is reused, and closes after a while without use', async () => {
  const { eyedropper, log } = setUp();
  await eyedropper.pick();
  await eyedropper.pick();
  assert.equal(log.filter((entry) => entry === 'lens open').length, 1);
  assert.ok(!log.includes('lens close'));
  await wait(100);
  assert.equal(log.filter((entry) => entry === 'lens close').length, 1);
});

test('it also closes when it was prepared but not used', async () => {
  const { eyedropper, log } = setUp();
  eyedropper.prepare();
  await wait(100);
  assert.deepEqual(log, ['lens open', 'lens close']);
});

test('it can be used again, even at the moment when it is closing', async () => {
  const { eyedropper, log } = setUp();
  await eyedropper.pick();
  while (!log.includes('lens close')) await wait(1);
  assert.deepEqual(await eyedropper.pick(), ['#123456']);
  assert.equal(log.filter((entry) => entry === 'lens open').length, 2);
});

test('closing the window while choosing cancels, and it does not close by itself', async () => {
  const { eyedropper, log } = setUp({ answer: null });
  const picked = eyedropper.pick();
  await wait(120);
  assert.ok(log.includes('lens show') && !log.includes('lens close'));
  eyedropper.closed();
  assert.equal(await picked, null);
  assert.equal(log.at(-1), 'show');
});
