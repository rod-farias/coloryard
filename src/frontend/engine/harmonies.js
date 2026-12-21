// SPDX-License-Identifier: GPL-3.0-or-later
//
// Colors that combine with another one, by their place in the wheel. The wheel is that
// of OKLCH, which follows the eye, so the opposite of a color may differ from the one
// in programs that use HSL.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';

// Degrees to turn from the given color.
export const HARMONIES = {
  complementary: [180],
  split: [150, 210],
  analogous: [-30, 30],
  triad: [120, 240],
  square: [90, 180, 270],
};

// With less color than this, in OKLCH chroma, the hue cannot be seen.
const GRAY = 0.01;

// The most vivid color of a hue that the screen can show. Each hue has it at another
// lightness: high for yellow, low for blue.
function mostVivid(h) {
  let best = null;
  for (let l = 0.4; l < 0.98; l += 0.01) {
    const color = fitToGamut({ l, c: 0.4, h });
    if (!best || color.c > best.c) best = color;
  }
  return best;
}

// The given color and those that go with it: all as light and, where the screen can
// show it, as vivid as it is; or, with `vivid`, the others as vivid as they can be.
// Null for a gray, which has no place in the wheel.
export function harmony(rgb, name, { vivid = false } = {}) {
  const { l, c, h } = rgbToOklch(rgb);
  if (c < GRAY) return null;
  const turned = (degrees) => {
    const hue = (h + degrees + 360) % 360;
    return parseHex(formatHex(oklchToRgb(vivid ? mostVivid(hue) : fitToGamut({ l, c, h: hue }))));
  };
  return [rgb, ...HARMONIES[name].map(turned)];
}
