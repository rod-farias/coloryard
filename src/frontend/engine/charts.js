// SPDX-License-Identifier: GPL-3.0-or-later
//
// Colors for chart series, which have to be told apart, also by color-blind people.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { CONTRAST, contrastRatio, ensureContrast } from './contrast.js';
import { closestPair, comparePair } from './vision.js';

const LIGHTNESS = [0.4, 0.46, 0.52, 0.58, 0.64, 0.68];
const HUE_STEP = 15;
// Beyond this margin, more difference does not help: prefer the better looking color.
// Asking for more from the start leaves room for the last colors, so the higher
// values are for the rare palettes where the first one ends with two alike.
const ENOUGH_MARGINS = [1.1, 1.3, 1.6, 2];
const VIVID = 0.04; // chroma from which a color reads as a color and not as a gray
const MIN_CHROMA = 0.09, MAX_CHROMA = 0.17;
// Pastels look cheerful because they are light. Darkened with the same chroma they
// turn dull, so they get at least this much. Muted palettes that are not pale stay muted.
const PASTEL_CHROMA = 0.14;
const PASTEL_LIGHTNESS = 0.72; // average from which a palette counts as pastel

const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

// Picks `count` series colors for the given background. Palette colors come first,
// in their order, unless they are confused with a previous one; those too pale for
// that background are made darker and more vivid. The rest are generated with a similar vividness.
// Every series stands out from the background, with a contrast of 3 or more.
export function buildChartColors(palette, background, count = 6) {
  const visible = (rgb) => contrastRatio(rgb, background) >= CONTRAST.graphics;
  const strengthen = (rgb) => {
    const { l, c, h } = rgbToOklch(rgb);
    if (visible(rgb) || c < VIVID || c >= PASTEL_CHROMA) return rgb;
    return oklchToRgb(fitToGamut({ l: Math.min(l, LIGHTNESS.at(-1)), c: PASTEL_CHROMA, h }));
  };
  const chosen = [];
  for (const original of palette) {
    const rgb = ensureContrast(strengthen(original), background, CONTRAST.graphics);
    if (chosen.length < count && rgb && marginTo(rgb, chosen) >= 1) chosen.push(rgb);
  }
  const vivid = palette.map(rgbToOklch).filter(({ c }) => c >= VIVID);
  const strongest = Math.max(0, ...vivid.map(({ c }) => c));
  const pastel = vivid.length > 0 && vivid.reduce((sum, { l }) => sum + l, 0) / vivid.length >= PASTEL_LIGHTNESS;
  const c = Math.min(MAX_CHROMA, Math.max(pastel ? PASTEL_CHROMA : MIN_CHROMA, strongest));
  const candidates = [];
  for (const l of LIGHTNESS) for (let h = 0; h < 360; h += HUE_STEP) {
    const rgb = parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h }))));
    if (!visible(rgb)) continue;
    // Dark yellows and cyans lose their chroma on screen and look muddy.
    candidates.push({ rgb, h, clean: Math.min(1, rgbToOklch(rgb).c / c) });
  }
  const results = [];
  for (const enough of ENOUGH_MARGINS) {
    const colors = complete(chosen, candidates, count, enough), worst = closestPair(colors);
    if (worst.distinct) return colors;
    results.push({ colors, margin: worst.margin });
  }
  return results.sort((a, b) => b.margin - a.margin)[0].colors;
}

const marginTo = (rgb, others) => Math.min(Infinity, ...others.map((other) => comparePair(rgb, other).margin));

function complete(given, candidates, count, enough) {
  const chosen = [...given];
  while (chosen.length < count) {
    let best = null, bestScore = -Infinity;
    const hues = chosen.map(rgbToOklch).filter((o) => o.c >= VIVID).map((o) => o.h);
    for (const { rgb, h, clean } of candidates) {
      // Being told apart comes first; then variety of hues and clean colors.
      const variety = Math.min(60, ...hues.map((other) => hueGap(other, h))) / 60;
      const score = 4 * Math.min(enough, marginTo(rgb, chosen)) + variety + clean;
      if (score > bestScore) { best = rgb; bestScore = score; }
    }
    chosen.push(best);
  }
  return chosen;
}
