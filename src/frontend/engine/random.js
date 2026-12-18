// SPDX-License-Identifier: GPL-3.0-or-later
import { fitToGamut, formatHex, oklchToRgb, parseHex } from './color.js';

// A pleasant main color, for people who start from nothing: any hue, but neither
// too pale, too dark nor too gray. `random` returns a number from 0 to 1.
export function randomColor(random = Math.random) {
  const l = 0.45 + 0.25 * random(), c = 0.1 + 0.08 * random(), h = 360 * random();
  return parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h }))));
}
