// SPDX-License-Identifier: GPL-3.0-or-later
//
// Gradients between two colors, mixed as the eye sees them and not in RGB.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { colorDistance } from './vision.js';

// How each mix is called in CSS. `soft` goes straight from one color to the other, so far
// hues pass near gray; `vivid` turns around the wheel, by the shorter side.
export const MIXES = { soft: 'oklab', vivid: 'oklch' };

// The first words of the gradient in CSS.
export const DIRECTIONS = {
  right: ['linear', 'to right'],
  down: ['linear', 'to bottom'],
  diagonal: ['linear', '135deg'], // not `to bottom right`, whose angle depends on the shape: Office has a fixed one
  center: ['radial', 'circle'],
};

const GRAY = 0.01; // with less chroma the hue cannot be seen, so that of the other color counts
const ALIKE = 0.04; // up to this distance two mixes look almost the same
const radians = (degrees) => degrees * Math.PI / 180;

// The color at `k` of the way, from 0 to 1.
export function mixColors(from, to, k, mix) {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const a = rgbToOklch(from), b = rgbToOklch(to), at = (x, y) => x + (y - x) * k;
  let c, h;
  if (mix === 'vivid') {
    const start = a.c < GRAY ? b.h : a.h, end = b.c < GRAY ? a.h : b.h;
    const turn = (end - start + 540) % 360 - 180;
    c = at(a.c, b.c);
    h = (start + turn * k + 360) % 360;
  } else {
    const x = at(a.c * Math.cos(radians(a.h)), b.c * Math.cos(radians(b.h)));
    const y = at(a.c * Math.sin(radians(a.h)), b.c * Math.sin(radians(b.h)));
    c = Math.hypot(x, y);
    h = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  return parseHex(formatHex(oklchToRgb(fitToGamut({ l: at(a.l, b.l), c, h }))));
}

// `count` colors evenly apart, both ends included.
export const gradientSteps = (from, to, count, mix) => Array.from({ length: count }, (_, i) => mixColors(from, to, i / (count - 1), mix));

// Whether both mixes look almost the same, as between neighboring hues.
export const mixesAlike = (from, to) => [0.25, 0.5, 0.75].every((k) => colorDistance(mixColors(from, to, k, 'soft'), mixColors(from, to, k, 'vivid')) < ALIKE);

// In CSS. Without `mix`, the program that draws it mixes the colors in RGB.
export function gradientCss(colors, direction, mix) {
  const [kind, words] = DIRECTIONS[direction];
  return `${kind}-gradient(${words}${mix ? ` in ${MIXES[mix]}` : ''}, ${colors.map(formatHex).join(', ')})`;
}

// A color to go to when none is chosen yet: a neighboring hue, clearly lighter or darker.
export function suggestEnd(rgb) {
  const { l, c, h } = rgbToOklch(rgb);
  return parseHex(formatHex(oklchToRgb(fitToGamut({ l: l > 0.6 ? l - 0.3 : l + 0.3, c: Math.max(c, 0.13), h: (h + 285) % 360 }))));
}
