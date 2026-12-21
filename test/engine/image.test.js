// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { colorAt, extractPalette } from '../../src/frontend/engine/image.js';
import { colorDistance } from '../../src/frontend/engine/vision.js';
import { box, disc, draw, noisy, strokes } from './drawing.js';

const found = (image) => extractPalette(image).map(({ rgb }) => formatHex(rgb));
const same = (image, ...expected) => assert.deepEqual(found(image).sort(), expected.sort());

test('gives the exact colors of a logo, without the blends of its contours', () => {
  same(draw(200, 100, '#ffffff', disc('#1f4e9e', 60, 50, 30), disc('#f5b700', 140, 50, 25)), '#ffffff', '#1f4e9e', '#f5b700');
  same(draw(200, 100, '#eeeeee', box('#222831', 10, 10, 60, 90), disc('#00adb5', 90, 50, 22), disc('#ff5722', 135, 40, 15), disc('#7b2cbf', 175, 60, 16)),
    '#eeeeee', '#222831', '#00adb5', '#ff5722', '#7b2cbf');
});

test('an image with fewer colors gives fewer', () => {
  same(draw(120, 60, '#0b6e4f'), '#0b6e4f');
  same(draw(200, 100, '#ffffff', disc('#4a2110', 100, 50, 30)), '#ffffff', '#4a2110');
});

test('ignores what is transparent', () => {
  same(draw(200, 100, null, disc('#1f4e9e', 60, 50, 30)), '#1f4e9e');
  assert.deepEqual(extractPalette(draw(20, 20, null)), []);
});

test('uses half transparent pixels when there is nothing else', () => {
  const image = draw(50, 50, '#1f4e9e');
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 140;
  same(image, '#1f4e9e');
});

test('keeps small vivid details and thin strokes', () => {
  same(draw(300, 150, '#ffffff', box('#5a6470', 30, 30, 210, 120), disc('#d7263d', 250, 110, 6)), '#ffffff', '#5a6470', '#d7263d');
  same(draw(300, 150, '#fdfaf5', strokes('#7f2c1d', 40, 60, 160, 75, 2)), '#fdfaf5', '#7f2c1d');
});

test('ignores the leftover of a crop along the edge', () => {
  same(draw(300, 200, '#ffffff', disc('#2a9d8f', 150, 100, 50), box('#222831', 297, 0, 300, 200), box('#222831', 0, 198, 300, 200)), '#ffffff', '#2a9d8f');
});

const FIELD = [box('#02bba0', 0, 0, 100, 50), box('#04928d', 100, 0, 150, 50), box('#00e7ac', 150, 0, 200, 50), box('#064761', 200, 0, 300, 50)];

test('a near white takes the place of one of two similar colors', () => {
  const colors = found(draw(300, 150, '#bdd4d7', ...FIELD, box('#ffffff', 100, 90, 150, 125)));
  assert.equal(colors.length, 5);
  assert.ok(colors.includes('#ffffff'));
  assert.ok(!colors.includes('#04928d'));
});

test('a near white does not push out five clearly different colors', () => {
  same(draw(300, 150, '#222831', box('#00adb5', 0, 0, 75, 75), box('#ff5722', 75, 0, 150, 75), box('#f5b700', 150, 0, 225, 75), box('#7b2cbf', 225, 0, 300, 75), box('#ffffff', 130, 100, 175, 130)),
    '#222831', '#00adb5', '#ff5722', '#f5b700', '#7b2cbf');
});

test('noise changes the colors very little, and the result is always the same', () => {
  const image = noisy(draw(300, 150, '#ffffff', disc('#1f4e9e', 90, 75, 45), disc('#f5b700', 210, 75, 40)), 6), colors = extractPalette(image);
  assert.equal(colors.length, 3);
  for (const hex of ['#ffffff', '#1f4e9e', '#f5b700']) assert.ok(colors.some(({ rgb }) => colorDistance(rgb, parseHex(hex)) < 0.02), hex);
  assert.deepEqual(extractPalette(image), colors);
});

test('points at the middle of each color', () => {
  const [ball] = extractPalette(draw(200, 100, '#ffffff', disc('#1f4e9e', 60, 50, 30))).filter(({ rgb }) => formatHex(rgb) === '#1f4e9e');
  assert.ok(Math.abs(ball.x - 0.3) < 0.03 && Math.abs(ball.y - 0.5) < 0.05, JSON.stringify(ball));
});

test('large images are sampled, and it still points at each color', () => {
  const image = draw(1000, 600, '#ffffff', disc('#1f4e9e', 700, 200, 130), box('#f5b700', 60, 460, 200, 540)), colors = extractPalette(image);
  assert.equal(colors.length, 3);
  for (const { rgb, x, y } of colors) {
    const i = (Math.floor(y * 600) * 1000 + Math.floor(x * 1000)) * 4;
    assert.equal(formatHex({ r: image.data[i] / 255, g: image.data[i + 1] / 255, b: image.data[i + 2] / 255 }), formatHex(rgb));
  }
});

test('the color at a point is that of its pixel, also on the edges', () => {
  const image = draw(4, 2, '#ffffff', box('#c03030', 2, 0, 4, 2));
  const at = (x, y) => formatHex(colorAt(image, x, y));
  assert.deepEqual([at(0, 0), at(0.49, 0.9), at(0.5, 0), at(1, 1)], ['#ffffff', '#ffffff', '#c03030', '#c03030']);
  assert.equal(colorAt(draw(4, 2, null), 0.5, 0.5), null);
});

test('a click on a contour takes the clean color beside it, not the blend', () => {
  const image = draw(40, 40, '#ffffff', disc('#c03030', 20, 20, 9.7));
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const hex = formatHex(colorAt(image, (x + 0.5) / 40, (y + 0.5) / 40, 3));
    assert.ok(['#ffffff', '#c03030'].includes(hex), `${x} ${y} ${hex}`);
  }
});
