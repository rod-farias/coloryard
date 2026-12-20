// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelInRegion, pngSize, portalRegion, screenRegion } from '../../src/backend/screen.js';

const left = { x: 0, y: 0, width: 1920, height: 1080, scale: 1 };
const right = { x: 1920, y: 200, width: 1280, height: 800, scale: 1 };

test('a screenshot of one monitor is used whole', () => {
  assert.deepEqual(screenRegion({ width: 1920, height: 1080 }, left), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(screenRegion({ width: 1280, height: 800 }, right), { x: 0, y: 0, width: 1280, height: 800 });
});

test('a screenshot of the whole desktop is cut to one monitor', () => {
  const desktop = { width: 3200, height: 1080 };
  assert.deepEqual(screenRegion(desktop, left), { x: 0, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(screenRegion(desktop, right), { x: 1920, y: 200, width: 1280, height: 800 });
});

test('a scaled desktop has more pixels than units', () => {
  const screen = { x: 960, y: 0, width: 960, height: 540, scale: 2 };
  const region = screenRegion({ width: 3840, height: 1080 }, screen);
  assert.deepEqual(region, { x: 1920, y: 0, width: 1920, height: 1080 });
  assert.deepEqual(pixelInRegion({ x: 970, y: 5 }, screen, region), { x: 20, y: 10 });
});

test('the pointer stays inside the region', () => {
  const region = screenRegion({ width: 3200, height: 1080 }, right);
  assert.deepEqual(pixelInRegion({ x: 1920, y: 200 }, right, region), { x: 0, y: 0 });
  assert.deepEqual(pixelInRegion({ x: 9999, y: 0 }, right, region), { x: 1279, y: 0 });
});

test('on Wayland the scale comes from the image, not from the system', () => {
  const screen = { x: 0, y: 0, width: 1024, height: 640, scale: 2 }; // it is 1.25
  assert.deepEqual(portalRegion({ width: 1280, height: 800 }, [screen], screen), { x: 0, y: 0, width: 1280, height: 800 });
  assert.deepEqual(portalRegion({ width: 3200, height: 1080 }, [left, right], right), { x: 1920, y: 200, width: 1280, height: 800 });
});

test('reads the size of a PNG', () => {
  const bytes = new Uint8Array(24);
  bytes.set([0, 0, 5, 0, 0, 0, 3, 32], 16);
  assert.deepEqual(pngSize(bytes), { width: 1280, height: 800 });
});
