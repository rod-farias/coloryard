// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEyedropper } from '../../src/backend/eyedropper.js';
import { Denied } from '../../src/backend/portal.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A stand-in for tinyjs that writes down what happens.
function setUp({ capture = async () => ({ path: '/shot.png', width: 100, height: 100 }), answer = { hexes: ['#123456'] }, windows = false, hidesAtOnce = async () => true, fadeDelayMs = 1, portal = null, screens = null, getState = async () => ({}) } = {}) {
  const log = [], placed = [], pushed = [], opened = [];
  const screen = { id: 7, x: 0, y: 0, width: 100, height: 100, scale: 1 };
  let eyedropper;
  const png = new Uint8Array(24);
  png.set([0, 0, 0, 125, 0, 0, 0, 125], 16); // 125x125
  globalThis.tjs = {
    remove: async (path) => { log.push('remove ' + path); }, stat: async () => ({ mtim: new Date() }),
    open: async () => ({ read: async (bytes) => bytes.set(png), close: async () => {} }),
  };
  const lens = {
    getState, hide: () => log.push('lens hide'), show: () => log.push('lens show'), setFullscreen: (...args) => placed.push(['setFullscreen', ...args]),
    setPosition: (...args) => placed.push(['setPosition', ...args]), setSize: (...args) => placed.push(['setSize', ...args]),
    setLevel: (...args) => placed.push(['setLevel', ...args]),
    close: () => { log.push('lens close'); setTimeout(() => eyedropper.closed(), 10); },
    // The page loads the image, and the person answers.
    push: async (name, message) => { pushed.push(message); await eyedropper.frozen(); if (answer) eyedropper.done(answer); },
  };
  const app = {
    win: { open: (name, options) => { log.push('lens open'); opened.push(options); setTimeout(() => eyedropper.loaded(), 5); } },
    window: () => lens, hide: () => log.push('hide'), show: () => log.push('show'),
    mousePosition: async () => ({ x: 5, y: 5, screen }), captureScreen: capture, screens: async () => screens ?? [screen],
    files: { grant: async () => 'grant' },
  };
  eyedropper = createEyedropper(app, { idleMs: 60, hideDelayMs: 1, fadeDelayMs, windows, hidesAtOnce, wayland: !!portal, portal });
  return { eyedropper, log, placed, pushed, opened };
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

test('covers the monitor: fullscreen, or on Windows with its exact size in pixels and above the taskbar', async () => {
  const linux = setUp();
  await linux.eyedropper.pick();
  assert.deepEqual(linux.placed, [['setFullscreen', true, { screen: 7 }]]);
  const windows = setUp({ windows: true });
  await windows.eyedropper.pick();
  assert.deepEqual(windows.placed, [
    ['setPosition', 0, 0, { screen: 7, units: 'px' }], ['setSize', 100, 100, { units: 'px' }], ['setLevel', 'overlay'],
  ]);
});

test('on Windows the main window returns before the magnifier hides, to keep the foreground', async () => {
  const { eyedropper, log } = setUp({ windows: true });
  await eyedropper.pick();
  assert.deepEqual(log.slice(-2), ['show', 'lens hide']);
});

test('if Windows insists on fading the main window, it waits for that', async () => {
  const time = async (atOnce) => {
    const start = performance.now();
    await setUp({ windows: true, hidesAtOnce: async () => atOnce, fadeDelayMs: 200 }).eyedropper.pick();
    return performance.now() - start;
  };
  assert.ok(await time(false) >= 190);
  assert.ok(await time(true) < 190);
});

test('on Wayland it uses the portal, and works out the scale', async () => {
  const portal = { capture: async (hide) => { await hide(); return { path: '/shot.png', since: Date.now() }; } };
  const { eyedropper, log, placed, pushed } = setUp({ portal });
  assert.deepEqual(await eyedropper.pick(), ['#123456']);
  assert.deepEqual(log, ['lens open', 'hide', 'remove /shot.png', 'lens show', 'lens hide', 'show']);
  assert.deepEqual(placed, [['setFullscreen', true]]);
  assert.deepEqual(pushed[0].region, { x: 0, y: 0, width: 125, height: 125 });
  assert.equal(pushed[0].viewWidth, 100);
});

test('on Wayland it opens on the monitor of the app or, if that is not known, on the main one or the first', async () => {
  const portal = { capture: async (hide) => { await hide(); return { path: '/shot.png', since: Date.now() }; } };
  const two = [{ id: 0, x: 0, y: 0, width: 50, height: 100, scale: 1 }, { id: 1, x: 50, y: 0, width: 50, height: 100, scale: 1 }];
  const mainSecond = [two[0], { ...two[1], primary: true }];
  const fails = async () => { throw new Error('no state'); };
  for (const [screens, getState, expected] of [
    [two, async () => ({ screenId: 1 }), 1], [mainSecond, async () => ({ screenId: 0 }), 0],
    [two, async () => ({}), 0], [mainSecond, async () => ({}), 1], [mainSecond, fails, 1], [two, async () => ({ screenId: 9 }), 0],
  ]) {
    const { eyedropper, placed, pushed } = setUp({ portal, screens, getState });
    assert.deepEqual(await eyedropper.pick(), ['#123456']);
    assert.deepEqual(placed, [['setFullscreen', true, { screen: expected }]]);
    assert.equal(pushed[0].region.x, expected ? 63 : 0); // the image has 125 pixels for 100 units
  }
});

test('when screenshots are not allowed, it says so and gives the app back', async () => {
  const { eyedropper, log } = setUp({ portal: { capture: async () => { throw new Denied('no'); } } });
  assert.equal(await eyedropper.pick(), 'denied');
  assert.equal(log.at(-1), 'show');
});

test('on Windows nothing covers the corners of the image', async () => {
  const { eyedropper, opened } = setUp({ windows: true });
  await eyedropper.pick();
  assert.equal(opened[0].chrome.windowControls, false);
  assert.equal(opened[0].chrome.squareCorners, true);
});
