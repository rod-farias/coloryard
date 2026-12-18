// SPDX-License-Identifier: GPL-3.0-or-later
//
// Light-to-dark scales, with the step names that CSS frameworks made familiar.
import { fitToGamut, oklchToRgb, rgbToOklch } from './color.js';

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

// OKLCH lightness of each step. Every hue uses the same values, so that a step
// has nearly the same contrast in any color. See the guarantees in scale.test.js.
const LIGHTNESS = [0.975, 0.945, 0.89, 0.815, 0.72, 0.63, 0.545, 0.475, 0.41, 0.35, 0.265];
// Share of the strongest chroma of the scale: both ends fade towards gray.
const CHROMA = [0.12, 0.25, 0.45, 0.7, 0.92, 1, 1, 0.9, 0.78, 0.65, 0.45];

// A pale or very dark color may stand for a stronger one, but only up to this
// factor, or an almost gray input would produce a vivid scale.
const MAX_CHROMA_GAIN = 3;
const GRAY_TINT = 0.018;

function nearestStep(l) {
  let best = 0;
  for (let i = 1; i < LIGHTNESS.length; i++) {
    if (Math.abs(LIGHTNESS[i] - l) < Math.abs(LIGHTNESS[best] - l)) best = i;
  }
  return best;
}

const toSteps = (lightness, peak, h) => STEPS.map((step, i) => (
  { step, rgb: oklchToRgb(fitToGamut({ l: lightness[i], c: peak * CHROMA[i], h })) }));

// Moves the standard lightness values so that step `at` becomes exactly `l`. The
// ends stay in place, and the steps between them keep their proportions.
function bendLightness(l, at) {
  const first = LIGHTNESS[0], last = LIGHTNESS.at(-1), old = LIGHTNESS[at];
  return LIGHTNESS.map((v, i) => {
    if (i === at) return l;
    const end = i < at ? first : last;
    return end + (v - end) * (l - end) / (old - end);
  });
}

// Scale from one color: { base, steps: [{ step, rgb }] }, from light to dark.
// `base` is the name of the step closest to the given color.
//   'exact'  the color itself is that step, and the others are arranged around it
//   'even'   every step has its standard lightness, so the color may change slightly
export function buildScale(rgb, mode = 'exact') {
  if (mode !== 'exact' && mode !== 'even') throw new RangeError('unknown scale mode: ' + mode);
  const { l, c, h } = rgbToOklch(rgb);
  const at = nearestStep(l);
  const peak = c * Math.min(MAX_CHROMA_GAIN, 1 / CHROMA[at]);
  const steps = toSteps(mode === 'exact' ? bendLightness(l, at) : LIGHTNESS, peak, h);
  if (mode === 'exact') steps[at].rgb = rgb;
  return { base: STEPS[at], steps };
}

// Grays with a hint of the given color, which makes a design look of a piece.
// A gray input gives pure grays. `tint` is the strongest chroma allowed.
export function buildGrays(rgb, tint = GRAY_TINT) {
  const { c, h } = rgbToOklch(rgb);
  return { base: null, steps: toSteps(LIGHTNESS, Math.min(tint, c), h) };
}
