// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small images for the tests, as RGBA bytes. Shapes have soft contours, as a real logo.
import { parseHex } from '../../src/frontend/engine/color.js';

const bytes = (hex) => { const { r, g, b } = parseHex(hex); return [r, g, b].map((v) => Math.round(v * 255)); };

export function draw(width, height, background, ...shapes) {
  const data = new Uint8ClampedArray(width * height * 4);
  if (background) for (let i = 0; i < data.length; i += 4) data.set([...bytes(background), 255], i);
  for (const { hex, inside } of shapes) {
    const color = bytes(hex);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let hits = 0;
      for (const v of [0.125, 0.375, 0.625, 0.875]) for (const u of [0.125, 0.375, 0.625, 0.875]) if (inside(x + u, y + v)) hits++;
      if (!hits) continue;
      const i = (y * width + x) * 4, cover = hits / 16, under = data[i + 3] / 255, alpha = cover + under * (1 - cover);
      for (let k = 0; k < 3; k++) data[i + k] = Math.round((color[k] * cover + data[i + k] * under * (1 - cover)) / alpha);
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  return { data, width, height };
}

export const box = (hex, left, top, right, bottom) => ({ hex, inside: (x, y) => x >= left && x < right && y >= top && y < bottom });
export const disc = (hex, cx, cy, radius) => ({ hex, inside: (x, y) => Math.hypot(x - cx, y - cy) < radius });
// Slanted strokes, as thin text.
export const strokes = (hex, left, top, right, bottom, thickness) => ({
  hex, inside: (x, y) => x >= left && x < right && y >= top && y < bottom && (x + y * 0.35) % (thickness * 4) < thickness,
});

// Always the same noise, up to `amount` per channel, as a compressed photo has.
export function noisy({ data, width, height }, amount) {
  const out = new Uint8ClampedArray(data);
  let seed = 7;
  for (let i = 0; i < out.length; i++) if (i % 4 < 3) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    out[i] += Math.round((seed / 2147483648 - 0.5) * 2 * amount);
  }
  return { data: out, width, height };
}
