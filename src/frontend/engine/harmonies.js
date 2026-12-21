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

// The given color and those that go with it, all as light and, where the screen can
// show it, as vivid. Null for a gray, which has no place in the wheel.
export function harmony(rgb, name) {
  const { l, c, h } = rgbToOklch(rgb);
  if (c < GRAY) return null;
  const turned = (degrees) => parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h: (h + degrees + 360) % 360 }))));
  return [rgb, ...HARMONIES[name].map(turned)];
}
