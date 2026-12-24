// SPDX-License-Identifier: GPL-3.0-or-later
//
// Changes that a person makes to a proposal. They go through buildSystem again, so
// the result keeps all its guarantees of readable text and distinct chart colors.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { buildSystem, chooseParts, VIVID } from './system.js';

const WARM_HUE = 60, COOL_HUE = 240;
const MAX_TURN = 35; // degrees that full warmth turns a vivid color
const MAX_TINT = 0.025; // chroma that full warmth adds to grays and to the page
const MAX_FADE = 0.9; // share of the chroma that the dullest setting takes away
const GRAY_CHROMA = 0.018; // as strong as buildGrays lets a tint be
// The light theme needs a light page: below this, the text has too little contrast
// and the white cards look detached.
const MIN_PAGE_LIGHTNESS = 0.9;

export const UNADJUSTED = Object.freeze({ primary: null, accent: null, background: null, warmth: 0, vividness: 0 });
export const isAdjusted = (adjustments) => Object.keys(UNADJUSTED).some((key) => adjustments[key] !== UNADJUSTED[key]);

const toRgb = (lch) => parseHex(formatHex(oklchToRgb(fitToGamut(lch))));

// Vivid colors turn towards orange or blue, by the shortest way. Near grays have no
// hue to turn, so they take a little of that tint instead.
function shift(rgb, { warmth, vividness }) {
  if (!warmth && !vividness) return rgb;
  let { l, c, h } = rgbToOklch(rgb);
  const amount = Math.abs(warmth), pole = warmth > 0 ? WARM_HUE : COOL_HUE, neutral = c < VIVID;
  c *= vividness > 0 ? 1 + vividness : 1 + vividness * MAX_FADE;
  if (neutral) {
    const radians = Math.PI / 180, tint = MAX_TINT * amount;
    const a = c * Math.cos(h * radians) + tint * Math.cos(pole * radians);
    const b = c * Math.sin(h * radians) + tint * Math.sin(pole * radians);
    c = Math.hypot(a, b);
    h = (Math.atan2(b, a) / radians + 360) % 360;
    l = Math.min(l, 1 - 0.035 * amount); // pure white has no room for a tint
  } else {
    const gap = ((pole - h + 540) % 360) - 180;
    h = (h + Math.sign(gap) * Math.min(Math.abs(gap), MAX_TURN * amount) + 360) % 360;
  }
  return toRgb({ l, c, h });
}

// The closest color that works as a page background.
export function asBackground(rgb) {
  const { l, c, h } = rgbToOklch(rgb);
  return l >= MIN_PAGE_LIGHTNESS ? rgb : toRgb({ l: MIN_PAGE_LIGHTNESS + 0.001, c, h });
}

// The colors of the source beyond the palette move as the palette does.
const moveFound = ({ series, ...status }, move) => ({
  ...(series && { series: series.map(move) }),
  ...Object.fromEntries(Object.entries(status).map(([name, rgb]) => [name, move(rgb)])),
});

// `proposal` is an entry of buildProposals. Adjustments:
//   primary, accent, background   rgb chosen by the person, or null. They are kept
//                                 exactly, except for a background that is too dark.
//   warmth, vividness             from -1 to 1; they move every color not chosen
export function adjustSystem({ system, palette, options }, adjustments) {
  if (!isAdjusted(adjustments)) return system;
  const { primary: chosen, accent, background } = adjustments;
  const move = (rgb) => shift(rgb, adjustments);
  const parts = options.parts ?? chooseParts(palette);
  const primary = chosen ?? move(system.roles.primary);
  const tint = rgbToOklch(options.grayTint ?? primary);
  return buildSystem(palette.map((rgb, i) => (i === parts.primary ? primary : move(rgb))), {
    ...options, parts,
    accent: accent ?? move(system.roles.accent),
    background: asBackground(background ?? move(system.roles.background)),
    grayTint: move(toRgb({ ...tint, l: 0.6, c: Math.min(tint.c, GRAY_CHROMA) })),
    ...(options.found && { found: moveFound(options.found, move) }),
  });
}
