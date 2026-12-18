// SPDX-License-Identifier: GPL-3.0-or-later
import { fitToGamut, formatHex, fromLinear, oklchToRgb, parseColor, parseHex, rgbToOklch, toLinear } from './color.js';

export const MAX_COLORS = 5;

// Color Hunt writes the colors of a palette together in its address.
const COLOR_HUNT = /colorhunt\.co\/palette\/((?:[0-9a-f]{6})+)/i;

// Reads color codes separated by spaces, commas or semicolons, or a Color Hunt link.
// Returns the colors, as displayable HEX values, or null when something is not a color.
export function parsePalette(text) {
  const link = COLOR_HUNT.exec(text);
  const parts = link ? link[1].match(/.{6}/g) : text.split(/[\s,;]+(?![^(]*\))/).filter(Boolean);
  const colors = parts.map(parseColor);
  if (!colors.length || colors.includes(null)) return null;
  return colors.map((rgb) => parseHex(formatHex(oklchToRgb(fitToGamut(rgbToOklch(rgb))))));
}

export const formatPalette = (colors) => colors.map(formatHex).join(' ');

// Average of an image area, given its RGBA bytes. It mixes light, as a blurred photo
// does; averaging the bytes themselves would come out too dark.
export function averageColor(bytes) {
  const sum = [0, 0, 0], count = bytes.length / 4;
  for (let i = 0; i < bytes.length; i++) if (i % 4 < 3) sum[i % 4] += toLinear(bytes[i] / 255);
  const [r, g, b] = sum.map((total) => fromLinear(total / count));
  return { r, g, b };
}
