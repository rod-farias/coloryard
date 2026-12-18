// SPDX-License-Identifier: GPL-3.0-or-later
//
// Colors for chart series, which have to be told apart, also by color-blind people.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { CONTRAST, contrastRatio, ensureContrast } from './contrast.js';
import { comparePair } from './vision.js';

const LIGHTNESS = [0.4, 0.46, 0.52, 0.58, 0.64, 0.68];
const HUE_STEP = 15;
// Beyond this margin, more difference does not help: prefer the better looking color.
const ENOUGH_MARGIN = 1.1;
const MIN_CHROMA = 0.09, MAX_CHROMA = 0.17;

const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

// Picks `count` series colors for the given background. Palette colors come first,
// in their order, darkened if they are too pale for that background, unless they are
// confused with a previous one. The rest are generated with a similar vividness.
// Every series stands out from the background, with a contrast of 3 or more.
export function buildChartColors(palette, background, count = 6) {
  const visible = (rgb) => contrastRatio(rgb, background) >= CONTRAST.graphics;
  const margin = (rgb, chosen) => Math.min(Infinity, ...chosen.map((other) => comparePair(rgb, other).margin));
  const chosen = [];
  for (const original of palette) {
    const rgb = ensureContrast(original, background, CONTRAST.graphics);
    if (chosen.length < count && rgb && margin(rgb, chosen) >= 1) chosen.push(rgb);
  }
  const vivid = palette.map(rgbToOklch).filter(({ c }) => c >= 0.04);
  const strongest = Math.max(0, ...vivid.map(({ c }) => c));
  const c = Math.min(MAX_CHROMA, Math.max(MIN_CHROMA, strongest));
  const candidates = [];
  for (const l of LIGHTNESS) for (let h = 0; h < 360; h += HUE_STEP) {
    const rgb = parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h }))));
    if (!visible(rgb)) continue;
    // Dark yellows and cyans lose their chroma on screen and look muddy.
    candidates.push({ rgb, h, clean: Math.min(1, rgbToOklch(rgb).c / c) });
  }
  while (chosen.length < count) {
    let best = null, bestScore = -Infinity;
    const hues = chosen.map(rgbToOklch).filter((o) => o.c >= 0.04).map((o) => o.h);
    for (const { rgb, h, clean } of candidates) {
      // Being told apart comes first; then variety of hues and clean colors.
      const variety = Math.min(60, ...hues.map((other) => hueGap(other, h))) / 60;
      const score = 4 * Math.min(ENOUGH_MARGIN, margin(rgb, chosen)) + variety + clean;
      if (score > bestScore) { best = rgb; bestScore = score; }
    }
    chosen.push(best);
  }
  return chosen;
}
