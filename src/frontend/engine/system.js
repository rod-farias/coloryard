// SPDX-License-Identifier: GPL-3.0-or-later
//
// Turns a palette of one to five colors into a color system: which color goes where.
import { buildChartColors } from './charts.js';
import { fitToGamut, formatHex, oklchToRgb, parseHex, rgbToOklch } from './color.js';
import { CONTRAST, contrastRatio, ensureContrast } from './contrast.js';
import { buildGrays, buildScale } from './scale.js';
import { colorDistance } from './vision.js';

const WHITE = parseHex('#ffffff'), BLACK = parseHex('#000000');
export const VIVID = 0.04; // chroma from which a color reads as a color and not as a gray
const TOO_LIGHT = 0.88; // lightness from which a color is more of a highlight than a main color
const DARK = 0.36; // lightness up to which a color works as text, and looks black in small areas
// How far a fill may be darkened to carry a white label (OKLCH lightness).
const MAX_DARKENING = 0.08;
// Distance from which a soft status background is seen over the areas around it.
export const SOFT_DISTANCE = 0.05;
const STATUS_HUES = { success: 150, warning: 75, error: 27 };
const STATUS_STEPS = { success: 600, warning: 400, error: 600 }; // of their computed scales

const hueGap = (from, to) => ((to - from + 540) % 360) - 180; // signed, -180 to 180
// Work with the rounded HEX values that people end up with, or a contrast of
// exactly 4.5 can become 4.498 in the exported color.
const rounded = (rgb) => parseHex(formatHex(rgb));
const stepOf = (scale, step) => rounded(scale.steps.find((s) => s.step === step).rgb);
const contrastOnAll = (rgb, backgrounds) => Math.min(...backgrounds.map((b) => contrastRatio(rgb, b)));

// Vivid colors of medium lightness make the best buttons and links.
function prominence({ l, c }) {
  return c * Math.max(0.2, 1 - 1.5 * Math.abs(l - 0.58));
}

const describe = (palette) => palette.map((rgb, index) => ({ rgb, index, ...rgbToOklch(rgb) }));

// Which color of the palette plays each part: indexes, or null when none suits. `lead`
// is the index of the color that should be the primary, if it is vivid and not too light.
export function chooseParts(palette, lead = null) {
  const items = describe(palette.map(rounded));
  const vivid = items.filter(({ c }) => c >= VIVID).sort((a, b) => prominence(b) - prominence(a));
  // Without any vivid color, the darkest gray leads.
  const primary = vivid.find(({ index, l }) => index === lead && l < TOO_LIGHT) ?? vivid[0] ?? items.toSorted((a, b) => a.l - b.l)[0];
  const others = vivid.filter((item) => item !== primary && item.l > DARK);
  const difference = (item) => prominence(item) * (0.3 + Math.abs(hueGap(primary.h, item.h)) / 180);
  const accent = others.sort((a, b) => difference(b) - difference(a))[0] ?? null;
  const rest = items.filter((item) => item !== primary && item !== accent);
  const light = rest.filter(({ l, c }) => l >= 0.93 && c <= VIVID).sort((a, b) => b.l - a.l)[0] ?? null;
  const dark = rest.filter(({ l }) => l <= DARK).sort((a, b) => a.l - b.l)[0] ?? null;
  const [accentIndex, lightIndex, darkIndex] = [accent, light, dark].map((item) => item?.index ?? null);
  return { primary: primary.index, accent: accentIndex, light: lightIndex, dark: darkIndex };
}

// An accent for palettes that have only one vivid color: across the color wheel,
// but not directly opposite, which tends to clash.
function inventAccent({ c, h }) {
  const gray = c < VIVID;
  return oklchToRgb(fitToGamut({ l: 0.6, c: gray ? 0.14 : Math.min(0.16, Math.max(0.1, c)), h: gray ? 255 : (h + 150) % 360 }));
}

// Green, amber and red that lean slightly towards the primary color.
function statusColor(hue, primary) {
  const gray = primary.c < VIVID;
  const lean = gray ? 0 : Math.max(-8, Math.min(8, hueGap(hue, primary.h) * 0.1));
  const c = Math.min(0.18, Math.max(0.12, primary.c));
  return oklchToRgb(fitToGamut({ l: 0.6, c, h: (hue + lean + 360) % 360 }));
}

// Fill and label for buttons and other solid areas: { fill, label }.
// WCAG 2 overrates dark text on vivid medium colors: on a strong orange it prefers
// black, although white is easier to read. So a fill that is nearly dark enough for
// white is darkened a little. Lighter fills, such as yellow, get a dark label.
function solid(color, dark) {
  const darker = ensureContrast(color, WHITE, CONTRAST.text);
  if (rgbToOklch(color).l - rgbToOklch(darker).l <= MAX_DARKENING) return { fill: darker, label: WHITE };
  return { fill: color, label: [dark, BLACK].find((rgb) => contrastRatio(rgb, color) >= CONTRAST.text) };
}

// Lightest step at which all the soft status backgrounds stand out from the areas
// they are placed on. All of them share it, to look like one set.
function softStatusStep(scales, grounds) {
  const visible = (step) => Object.keys(STATUS_HUES).every((name) =>
    grounds.every((ground) => colorDistance(stepOf(scales[name], step), ground) >= SOFT_DISTANCE));
  return [100, 200, 300].find(visible) ?? 300;
}

// Corrects a color until it reads on every given background.
function readableOn(rgb, backgrounds, ratio) {
  const hardest = backgrounds.toSorted((a, b) => contrastRatio(BLACK, a) - contrastRatio(BLACK, b))[0];
  const fixed = ensureContrast(rgb, hardest, ratio);
  return fixed && contrastOnAll(fixed, backgrounds) >= ratio ? fixed : BLACK;
}

// Result:
//   roles    name -> rgb, for a light theme. Each family (primary, accent, success,
//            warning, error) has its color, a solid fill and a soft background, with
//            a text color for both: primary, primaryFill, onPrimaryFill, primarySoft,
//            onPrimarySoft. The fill may be slightly darker than the color itself.
//   charts   six series colors
//   scales   primary, accent, gray, success, warning, error
//   source   which input became primary, accent, background and text (index or null)
// Options:
//   scale       'exact' or 'even'; see scale.js
//   accent      rgb to use instead of the accent chosen from the palette
//   background  rgb to use instead of the page background; it must be very light
//   grayTint    rgb that tints the grays instead of the primary color
//   parts       result of chooseParts, to keep it when the colors have changed
//   found       more colors of the source, beyond the palette, to use instead of
//               computing them: { series: [rgb], success, warning, error }, all optional.
//               They are kept as they are where they can be read, like the palette.
export function buildSystem(input, { scale = 'exact', accent: givenAccent, background: givenBackground, grayTint, parts, found = {} } = {}) {
  if (input.length < 1 || input.length > 5) throw new RangeError('a palette has one to five colors');
  const palette = input.map(rounded);
  const items = describe(palette), chosen = parts ?? chooseParts(palette);
  const [primary, accent, light, dark] = ['primary', 'accent', 'light', 'dark'].map((part) => items[chosen[part]] ?? null);
  const scales = {
    primary: buildScale(primary.rgb, scale),
    accent: buildScale(givenAccent ? rounded(givenAccent) : accent?.rgb ?? inventAccent(primary), scale),
    gray: buildGrays(grayTint ?? primary.rgb),
  };
  for (const [name, hue] of Object.entries(STATUS_HUES)) {
    scales[name] = found[name] ? buildScale(rounded(found[name]), scale) : buildScale(statusColor(hue, primary), 'even');
  }

  const background = givenBackground ? rounded(givenBackground) : light?.rgb ?? stepOf(scales.gray, 50);
  const surface = WHITE; // cards, tables, dialogs
  const grounds = [background, surface];
  const darkReads = dark && contrastOnAll(dark.rgb, grounds) >= CONTRAST.enhancedText;
  const text = darkReads ? dark.rgb : readableOn(stepOf(scales.gray, 900), grounds, CONTRAST.enhancedText);
  const roles = {
    background, surface, text,
    textMuted: readableOn(stepOf(scales.gray, 600), grounds, CONTRAST.text),
    border: stepOf(scales.gray, 200),
    borderStrong: readableOn(stepOf(scales.gray, 500), grounds, CONTRAST.graphics), // form fields
    link: readableOn(stepOf(scales.primary, scales.primary.base), grounds, CONTRAST.text),
  };
  const families = { primary: scales.primary.base, accent: scales.accent.base };
  for (const [name, step] of Object.entries(STATUS_STEPS)) families[name] = found[name] ? scales[name].base : step;
  const statusStep = softStatusStep(scales, [...grounds, stepOf(scales.primary, 100)]);
  for (const [name, step] of Object.entries(families)) {
    const suffix = name[0].toUpperCase() + name.slice(1);
    const color = stepOf(scales[name], step), { fill, label } = solid(color, text);
    const soft = stepOf(scales[name], name in STATUS_HUES ? statusStep : 100);
    roles[name] = color;
    roles[name + 'Fill'] = fill;
    roles['on' + suffix + 'Fill'] = label;
    roles[name + 'Soft'] = soft;
    roles['on' + suffix + 'Soft'] = readableOn(stepOf(scales[name], 800), [soft], CONTRAST.text);
  }
  const series = [roles.primary, roles.accent, ...palette.filter((rgb) => rgb !== primary.rgb && rgb !== accent?.rgb && rgb !== dark?.rgb && rgbToOklch(rgb).c >= VIVID),
    ...(found.series ?? []).map(rounded)];
  return {
    roles, scales,
    charts: buildChartColors(series, surface),
    source: { primary: primary.index, accent: givenAccent ? null : accent?.index ?? null, background: givenBackground ? null : light?.index ?? null, text: darkReads ? dark.index : null },
  };
}
