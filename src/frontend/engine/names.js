// SPDX-License-Identifier: GPL-3.0-or-later
import { rgbToOklch } from './color.js';
import { VIVID } from './system.js';

// Upper limit of each hue, in OKLCH degrees.
const HUES = [[10, 'pink'], [40, 'red'], [75, 'orange'], [115, 'yellow'], [170, 'green'], [215, 'teal'], [275, 'blue'], [325, 'purple'], [360, 'pink']];
const BROWN_LIGHTNESS = 0.5, PURPLE_LIGHTNESS = 0.5; // dark oranges and dark pinks
const GOLDEN_HUE = 95, GOLDEN_LIGHTNESS = 0.6; // dark golden yellows are brown too
export const COLOR_NAMES = ['black', 'white', 'gray', 'brown', ...new Set(HUES.map(([, name]) => name))];

// The everyday name of a color, as a key of `colorNames` in the locales.
export function colorName(rgb) {
  const { l, c, h } = rgbToOklch(rgb);
  if (c < VIVID) return l < 0.25 ? 'black' : l > 0.95 ? 'white' : 'gray';
  const name = HUES.find(([limit]) => h <= limit)[1];
  if (name === 'orange' && l < BROWN_LIGHTNESS) return 'brown';
  if (name === 'yellow' && h < GOLDEN_HUE && l < GOLDEN_LIGHTNESS) return 'brown';
  if (name === 'pink' && h > 180 && h < 345 && l < PURPLE_LIGHTNESS) return 'purple';
  return name;
}

// The name itself or, when it is taken, the same one with the next free number.
export function uniqueName(name, taken) {
  if (!taken.includes(name)) return name;
  const [, stem, digits] = /^(.*?)(?: (\d{1,6}))?$/.exec(name);
  let number = digits ? Number(digits) + 1 : 2;
  while (taken.includes(`${stem} ${number}`)) number++;
  return `${stem} ${number}`;
}
