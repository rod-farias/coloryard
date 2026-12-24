// SPDX-License-Identifier: GPL-3.0-or-later
//
// Several clearly different color systems from the same starting palette.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { buildSystem, VIVID } from './system.js';
import { colorDistance } from './vision.js';

export const PROPOSAL_COUNT = 6;
const NEUTRAL_HUE = 255; // blue, for palettes made only of grays
const WARM_HUE = 75, COOL_HUE = 250;
// Two proposals closer than this look like the same one.
export const MIN_DIFFERENCE = 0.08;

const color = (l, c, h) => parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h: (h + 360) % 360 }))));
const limit = (v, min, max) => Math.min(max, Math.max(min, v));
const hueGap = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const isWarm = (h) => h < 110 || h >= 330;

// Yellows are only vivid when light; at medium lightness they turn olive or mustard.
const YELLOW_LIGHTNESS = 0.82;
const isYellow = (h) => hueGap(h, 90) <= 25;
const accent = (l, c, h) => color(isYellow(h) ? YELLOW_LIGHTNESS : l, c, h);

// How different two systems look, judging by what fills the most space or draws
// the eye. Backgrounds vary little but cover everything, so they weigh much more.
export function systemDifference(a, b) {
  const apart = (role) => colorDistance(a.roles[role], b.roles[role]);
  return apart('primary') + 0.8 * apart('accent') + 4 * apart('background');
}

// Without a second vivid color, the accent is another tone of the main one.
const otherTone = ({ l, c, h }) => color(l > 0.55 ? l - 0.2 : l + 0.2, c, h);

// Each entry: id -> (palette, main, second) -> [palette, options], where `main` and
// `second` are the primary and accent of the palette in OKLCH; `second` may be null.
// The text that explains them is in ../locales.
const VARIANTS = {
  // the given colors as they are
  faithful: (palette, main, second) => [palette, second ? {} : { accent: otherTone(main) }],
  // the same hues, much less vivid, over a plain gray page
  sober: (palette, main, second) => {
    const quiet = (c) => (c < VIVID ? c : Math.max(VIVID, c * 0.4));
    const colors = palette.map((rgb) => { const { l, c, h } = rgbToOklch(rgb); return color(l, quiet(c), h); });
    return [colors, { background: color(0.955, 0.003, main.h), ...(!second && { accent: otherTone({ ...main, c: quiet(main.c) }) }) }];
  },
  // stronger main color, an accent a third of the wheel away, and a tinted page
  vivid: (palette, { l, c, h }) => [
    [color(isYellow(h) ? YELLOW_LIGHTNESS : limit(l, 0.5, 0.68), Math.max(0.19, c * 1.3), h)],
    { accent: accent(0.68, 0.17, h + 120), background: color(0.955, 0.03, h) },
  ],
  // the accent sits next to the main color, on the side that the palette does not use
  calm: (palette, { c, h }, second) => {
    const side = isWarm(h) ? 50 : -50;
    const taken = second && hueGap(second.h, h + side) < 45;
    return [palette, { accent: accent(0.6, limit(c, 0.08, 0.14), h + (taken ? -side : side)) }];
  },
  // the accent is the opposite color
  contrasting: (palette, { c, h }) => [palette, { accent: accent(0.64, limit(c, 0.13, 0.18), h + 180) }],
  // page and grays lean to the temperature that the main color does not have
  warm: (palette) => [palette, { background: color(0.965, 0.03, WARM_HUE), grayTint: color(0.6, 0.1, WARM_HUE) }],
  cool: (palette) => [palette, { background: color(0.955, 0.025, COOL_HUE), grayTint: color(0.6, 0.1, COOL_HUE) }],
  // Spares, for when some of the above come out alike:
  deep: (palette, { l, c, h }) => [[color(limit(l - 0.2, 0.3, 0.42), Math.max(c, 0.08), h)], { accent: accent(0.7, 0.14, h + 60) }],
  soft: (palette, { c, h }) => [[color(0.78, limit(c * 0.7, 0.07, 0.1), h)], { accent: accent(0.8, 0.08, h - 90) }],
  triad: (palette, { h }) => [palette, { accent: accent(0.6, 0.15, h - 120) }],
};

// Returns PROPOSAL_COUNT entries { id, system, palette, options }, the faithful one
// first. The last two are what buildSystem received, for adjust.js to start from.
// The `options` given here are those of buildSystem and apply to all of them, except
// `parts` to those that make a palette of their own, from the main color. `found`
// is the option of buildSystem with more colors of the source, only for the faithful
// one: the others change the colors on purpose.
export function buildProposals(palette, options = {}, found = null) {
  const { source } = buildSystem(palette, options), { parts, ...common } = options;
  const main = rgbToOklch(palette[source.primary]), gray = main.c < VIVID;
  const second = source.accent === null ? null : rgbToOklch(palette[source.accent]);
  const temperature = !gray && isWarm(main.h) ? 'cool' : 'warm';
  const order = ['faithful', 'sober', 'vivid', 'calm', 'contrasting', temperature, 'deep', 'soft', 'triad'];
  const proposals = [];
  for (const id of order) {
    if (proposals.length === PROPOSAL_COUNT) break;
    const [colors, extra] = VARIANTS[id](palette, gray ? { ...main, h: NEUTRAL_HUE } : main, second);
    const all = { ...common, ...(parts && colors.length === palette.length && { parts }), ...extra, ...(id === 'faithful' && found && { found }) }, system = buildSystem(colors, all);
    if (proposals.every((other) => systemDifference(system, other.system) >= MIN_DIFFERENCE)) proposals.push({ id, system, palette: colors, options: all });
  }
  return proposals;
}
