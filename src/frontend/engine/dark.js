// SPDX-License-Identifier: GPL-3.0-or-later
//
// The dark version of a color system. It comes only from the final colors of the light
// one, { roles, charts }, which is all that a saved palette keeps. The colors of the
// palette stay as they are where they can be seen on a dark background.
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { CONTRAST, contrastRatio, ensureContrast } from './contrast.js';
import { SOFT_DISTANCE, VIVID } from './system.js';
import { colorDistance, comparePair } from './vision.js';

const WHITE = parseHex('#ffffff'), BLACK = parseHex('#000000');
const FAMILIES = ['primary', 'accent', 'success', 'warning', 'error'];
const STATUS = ['success', 'warning', 'error'];

// OKLCH lightness. The text of the light version becomes the background when it is this
// dark; otherwise a nearly black one is made.
const OWN_BACKGROUND = [0.15, 0.29], BACKGROUND = 0.2;
const TEXT = 0.94, MUTED = 0.74, STRONG_BORDER = 0.56, ON_SOFT = 0.86;
// Steps of lightness over the background. Areas nearer to the reader are lighter, as
// shadows are hardly seen in the dark.
const SURFACE = 0.05, BORDER = 0.14, SOFT = 0.12, MAX_SOFT = 0.3;
const GRAY_TINT = 0.02, OWN_TINT = 0.04, SOFT_CHROMA = 0.06, ON_SOFT_CHROMA = 0.09;

const make = (l, c, h) => parseHex(formatHex(oklchToRgb(fitToGamut({ l, c, h }))));
// The same color with another lightness, and no more chroma than `most`.
const withLightness = (rgb, l, most) => { const { c, h } = rgbToOklch(rgb); return make(l, Math.min(c, most), h); };
const isGray = ({ r, g, b }) => r === g && g === b;

export function buildDark({ roles, charts }) {
  const lightness = rgbToOklch(roles.text).l;
  const isOwn = lightness >= OWN_BACKGROUND[0] && lightness <= OWN_BACKGROUND[1];
  // Black has no hue to tint the rest with; the secondary text may have it.
  const background = isOwn ? roles.text : withLightness(isGray(roles.text) ? roles.textMuted : roles.text, BACKGROUND, GRAY_TINT);
  const base = rgbToOklch(background).l;
  const gray = (l) => withLightness(background, l, OWN_TINT);
  const surface = gray(base + SURFACE);
  // The surface is the lighter of the two, so what reads on it reads on the background.
  const on = (rgb, ratio) => ensureContrast(rgb, surface, ratio);
  const dark = {
    background, surface,
    text: on(withLightness(roles.background, TEXT, GRAY_TINT), CONTRAST.enhancedText),
    textMuted: on(gray(MUTED), CONTRAST.text),
    border: gray(base + BORDER),
    borderStrong: on(gray(STRONG_BORDER), CONTRAST.graphics),
    link: on(roles.link, CONTRAST.text),
  };
  const soft = softColors(roles, base, [background, surface]);
  for (const name of FAMILIES) {
    const suffix = name[0].toUpperCase() + name.slice(1);
    const fill = on(roles[name + 'Fill'], CONTRAST.graphics);
    dark[name] = on(roles[name], CONTRAST.graphics);
    dark[name + 'Fill'] = fill;
    dark[`on${suffix}Fill`] = [roles[`on${suffix}Fill`], WHITE, background, BLACK].find((rgb) => contrastRatio(rgb, fill) >= CONTRAST.text);
    dark[name + 'Soft'] = soft[name];
    dark[`on${suffix}Soft`] = ensureContrast(withLightness(roles[name], ON_SOFT, ON_SOFT_CHROMA), soft[name], CONTRAST.text);
  }
  return { roles: dark, charts: liftSeries(charts, surface) };
}

// Soft backgrounds: those of the states share the first lightness at which all of them
// are seen on the page, on cards and on a selected row, which has the soft primary.
function softColors(roles, base, grounds) {
  const soft = (name, step) => withLightness(roles[name], base + step, SOFT_CHROMA);
  const primary = soft('primary', SOFT), all = [...grounds, primary];
  const isSeen = (step) => STATUS.every((name) => all.every((ground) => colorDistance(soft(name, step), ground) >= SOFT_DISTANCE));
  let step = SOFT;
  while (step < MAX_SOFT && !isSeen(step)) step += 0.01;
  return { primary, accent: soft('accent', SOFT), ...Object.fromEntries(STATUS.map((name) => [name, soft(name, step)])) };
}

// --- Charts

const LIFT_STEP = 0.03, MAX_LIFT = 0.92; // lightness to try for a series
const MIN_CHROMA = 0.09; // of a vivid series when it is made lighter, or it would look gray
const ENOUGH = 1.05; // margin between two series; see comparePair
const TURNS = [0, 12, -12, 24, -24]; // degrees of hue, tried only when lightness is not enough
const TURN_COST = 0.01; // against lightness, for each degree
const KEPT = 40; // partial solutions kept for each series

// Each series keeps its place and its hue, so that a chart means the same in both
// versions, and changes its lightness as little as it can for all of them to be seen and
// told apart. Two dark colors that differ only in lightness may both have to move.
function liftSeries(charts, surface) {
  const options = (rgb, turns) => {
    const { l, c, h } = rgbToOklch(rgb), vivid = c >= VIVID, list = [{ rgb: parseHex(formatHex(rgb)), cost: 0 }];
    for (const turn of vivid ? turns : [0]) for (let to = 0.44; to <= MAX_LIFT; to += LIFT_STEP) {
      list.push({ rgb: make(to, vivid ? Math.max(c, MIN_CHROMA) : c, h + turn), cost: Math.abs(to - l) + Math.abs(turn) * TURN_COST });
    }
    return list.filter((option) => contrastRatio(option.rgb, surface) >= CONTRAST.graphics);
  };
  let best = null;
  for (const turns of [[0], TURNS]) {
    let partial = [{ colors: [], cost: 0, margin: Infinity }];
    for (const rgb of charts) {
      const next = [], choices = options(rgb, turns);
      for (const { colors, cost, margin } of partial) for (const option of choices) {
        const worst = Math.min(margin, ...colors.map((other) => comparePair(other, option.rgb).margin));
        next.push({ colors: [...colors, option.rgb], cost: cost + option.cost, margin: worst });
      }
      // Being told apart comes first, up to what is enough.
      partial = next.sort((a, b) => Math.min(b.margin, ENOUGH) - Math.min(a.margin, ENOUGH) || a.cost - b.cost).slice(0, KEPT);
    }
    if (!best || partial[0].margin > best.margin) [best] = partial;
    if (best.margin >= 1) break;
  }
  return best.colors;
}
