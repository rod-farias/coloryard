// SPDX-License-Identifier: GPL-3.0-or-later
//
// Readability, as defined by WCAG 2: https://www.w3.org/TR/WCAG22/#contrast-minimum
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch, toLinear } from './color.js';

// Minimum ratios. Large text is 24 px, or 18.66 px bold, and up.
export const CONTRAST = { text: 4.5, largeText: 3, graphics: 3, enhancedText: 7, enhancedLargeText: 4.5 };

const LIGHTNESS_STEP = 0.0025;

// Relative luminance, from 0 (black) to 1 (white).
export function luminance({ r, g, b }) {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

// From 1 (same luminance) to 21 (black on white). The order does not matter.
export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// What two colors are good for: 'AAA', 'AA' or null for text and for large text, and
// whether they are enough for icons and borders.
export function contrastLevels(a, b) {
  const ratio = contrastRatio(a, b), level = (enhanced, minimum) => (ratio >= enhanced ? 'AAA' : ratio >= minimum ? 'AA' : null);
  return {
    ratio,
    text: level(CONTRAST.enhancedText, CONTRAST.text),
    largeText: level(CONTRAST.enhancedLargeText, CONTRAST.largeText),
    graphics: ratio >= CONTRAST.graphics,
  };
}

// Never rounds up: 4.499 is not enough, so it must not read as 4.5.
export const formatRatio = (ratio) => String(Math.floor(ratio * 100 + 1e-9) / 100);

// Returns the color itself if it already reaches the ratio against the background.
// Otherwise, the closest lighter or darker one that does, with the same hue. The
// check uses the rounded HEX value, which is what people end up with.
// Returns null when not even black or white is enough (only possible above 4.58).
export function ensureContrast(rgb, background, ratio = CONTRAST.text) {
  const passes = (candidate) => contrastRatio(candidate, background) >= ratio;
  if (passes(parseHex(formatHex(rgb)))) return rgb;
  const { l, c, h } = rgbToOklch(rgb);
  const steps = Math.ceil(1 / LIGHTNESS_STEP);
  for (let i = 1; i <= steps; i++) {
    const found = [l + i * LIGHTNESS_STEP, l - i * LIGHTNESS_STEP]
      .filter((v) => v > -LIGHTNESS_STEP && v < 1 + LIGHTNESS_STEP)
      .map((v) => parseHex(formatHex(oklchToRgb(fitToGamut({ l: v, c, h })))))
      .filter(passes);
    // Both directions work at once only against a middle gray: keep the stronger.
    if (found.length) return found.sort((a, b) => contrastRatio(b, background) - contrastRatio(a, background))[0];
  }
  return null;
}
