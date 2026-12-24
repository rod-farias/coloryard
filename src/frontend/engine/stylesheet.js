// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the colors of a style sheet, CSS, SCSS or LESS, and chooses the few that make
// its palette. A style sheet may have hundreds of colors, most of them shades, grays and
// colors of a framework that the site never uses, so what counts is where and how often
// each one is used, not how often it is written.
import { formatHex, parseColor, rgbToOklch } from './color.js';
import { NAMED_COLORS } from './named-colors.js';
import { MAX_COLORS } from './palette.js';

// How much one use is worth, by property: areas say more about a site than text, and
// text more than lines and shadows.
const PROPERTY_WEIGHT = [
  [/^(background(-color|-image)?|fill)$/, 3],
  [/^(color|accent-color)$/, 2],
  [/^(border|outline|stroke|text-decoration|column-rule)(-|$)|^caret-color$/, 1],
  [/shadow$/, 0.5],
];
const OTHER_WEIGHT = 0.5;
const DEFINED_WEIGHT = 0.25; // a variable that is never used, as frameworks have many
const BRAND_BOOST = 2; // uses of a variable named as a brand color are worth this many
const BRAND = /(^|[-_])(primary|brand|accent|main|secondary|theme|highlight)(-colou?r|-base|-500|-default)?$/i;
const DARK_WEIGHT = 0.25; // of a use inside a dark theme, a second look at the same site
const MAX_DEPTH = 5; // of variables that point at other variables

// Distances in Oklab, as in image.js: 0.02 is hardly visible.
const SAME_COLOR = 0.02;
const MIN_DISTANCE = 0.09; // two chosen colors are at least this far apart
const MIN_SCORE = 0.15; // against the best color, for one more to be chosen
const VIVID = 0.04; // chroma from which a color is not a gray
const MAX_VIVID = 3; // vivid colors chosen at first; 2 or 3 are enough for a palette
const LIGHT = 0.93, DARK = 0.36; // lightness of a page background and of text

const NAMES = new Map(NAMED_COLORS.map(({ css, rgb }) => [css, rgb]));
// Names only as whole words: not "red" in --red or in red-500.
const TOKEN = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|oklch)\\([^()]*\\)|(?<![\\w$@-])(?:${[...NAMES.keys()].join('|')})(?![\\w-])`, 'gi');
const REFERENCE = /var\(\s*(--[\w-]+)|([$@][\w-]+)/g;

// The opaque colors written in a value, as rgb. Translucent ones are left out: they
// are shadows and overlays, not colors of the palette.
// Names only count where a color goes: not in grid-area: red.
function colorsIn(value, names = true) {
  return [...value.replace(REFERENCE, ' ').matchAll(TOKEN)]
    .map(([token]) => (NAMES.has(token.toLowerCase()) ? (names ? NAMES.get(token.toLowerCase()) : null) : parseColor(token)))
    .filter(Boolean);
}
const COLOR_PROPERTY = /colou?r|background|border|outline|fill|stroke|shadow|text-decoration|column-rule/;

// Text without comments, strings and url(), which may hold a # that is not a color.
// One pass from left to right, so that none is read inside another: a data url may
// hold "//" or quotes, and a comment may hold a quote. "//" comments are SCSS and LESS.
const STRING = String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'`;
const SKIPPED = new RegExp(String.raw`\/\*[\s\S]*?(?:\*\/|$)|url\(\s*(?:${STRING}|[^)]*)\s*\)|${STRING}|(?<!:)\/\/[^\n]*`, 'gi');
// A string of one word keeps it, as in [data-theme="dark"], behind a _ that no color
// name follows.
const clean = (text) => text.replace(SKIPPED, (skipped) => (/^(["'])[\w-]+\1$/.test(skipped) ? `_${skipped.slice(1, -1)}` : ' '));

// [property, value, dark] for every declaration, also in nested blocks and at the top
// level, where SCSS and LESS define their variables. dark: it is inside a dark theme,
// such as @media (prefers-color-scheme: dark) or .dark, [data-theme="dark"].
const DARK_THEME = /prefers-color-scheme\s*:\s*dark|\[data-[\w-]*(theme|mode|scheme)[\w-]*\s*=\s*_?dark\b|(^|,)\s*(:root|html|body)?\.(dark|dark-mode|dark-theme|theme-dark)(?![\w-])/i;
function declarations(text) {
  const found = [], preludes = [];
  let start = 0;
  // A piece of text that ends at ; { or }: declarations, or a selector before a block.
  const read = (piece, inBlock) => {
    const colon = piece.indexOf(':');
    if (colon <= 0) return;
    const property = piece.slice(0, colon).trim();
    // At the top level, only variables: the rest is selectors and at-rules.
    if (!inBlock && !/^[$@][\w-]+$/.test(property)) return;
    found.push([property, piece.slice(colon + 1).trim(), preludes.some((prelude) => DARK_THEME.test(prelude))]);
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char !== ';' && char !== '{' && char !== '}') continue;
    const piece = text.slice(start, i);
    start = i + 1;
    if (char === '{') preludes.push(piece.trim());
    else {
      read(piece, preludes.length > 0);
      if (char === '}') preludes.pop();
    }
  }
  read(text.slice(start), preludes.length > 0);
  return found;
}

const weightOf = (property) => PROPERTY_WEIGHT.find(([pattern]) => pattern.test(property))?.[1] ?? OTHER_WEIGHT;
const isVariable = (property) => /^(--|\$|@)/.test(property);

// Resolves to:
//   found    every distinct color, the most important first:
//            { rgb, weight, uses, names }, where names are the variables that hold it
//   chosen   the colors for a palette, two to five when the sheet has them
export function readStylesheet(text) {
  const all = declarations(clean(text));
  // Variables: the first definition outside a dark theme wins, as :root comes first and
  // later ones change it for some part of the page.
  const definitions = new Map();
  for (const dark of [false, true]) {
    for (const [property, value, inDark] of all) {
      if (inDark === dark && isVariable(property) && !definitions.has(property)) definitions.set(property, value);
    }
  }
  const resolve = (name, depth = 0) => {
    const value = definitions.get(name);
    if (value === undefined || depth > MAX_DEPTH) return [];
    const own = colorsIn(value);
    if (own.length) return own.slice(0, 1);
    const [reference] = [...value.matchAll(REFERENCE)];
    return reference ? resolve(reference[1] ?? reference[2], depth + 1) : [];
  };

  const colors = new Map(); // hex -> { rgb, weight, uses, names }
  const add = (rgb, weight, name, used = true) => {
    const hex = formatHex(rgb);
    if (!colors.has(hex)) colors.set(hex, { rgb, weight: 0, uses: 0, names: [] });
    const color = colors.get(hex);
    color.weight += weight;
    if (used) color.uses++;
    if (name && !color.names.includes(name)) color.names.push(name);
  };
  for (const [name] of definitions) for (const rgb of resolve(name)) add(rgb, DEFINED_WEIGHT * (BRAND.test(name) ? BRAND_BOOST : 1), name, false);
  for (const [property, value, dark] of all) {
    const weight = weightOf(property.toLowerCase()) * (dark ? DARK_WEIGHT : 1);
    for (const [, custom, preprocessed] of value.matchAll(REFERENCE)) {
      const name = custom ?? preprocessed;
      for (const rgb of resolve(name)) add(rgb, weight * (BRAND.test(name) ? BRAND_BOOST : 1), name);
    }
    if (!isVariable(property)) for (const rgb of colorsIn(value, COLOR_PROPERTY.test(property.toLowerCase()))) add(rgb, weight);
  }
  const found = merge([...colors.values()]);
  return { found, chosen: choose(found) };
}

// Variables named for the colors of a state, as in most frameworks: --bs-danger,
// $success, --color-warning. Lighter or darker versions have longer names.
// The color must look the part too, or a red warning would be taken for an error:
// [name, from hue, to hue] in OKLCH, which may go round past 360.
const STATES = {
  success: [/(^|[-_$@])(success|positive)(-colou?r|-base|-500|-default)?$/i, 115, 200],
  warning: [/(^|[-_$@])(warning|warn|caution)(-colou?r|-base|-500|-default)?$/i, 45, 115],
  error: [/(^|[-_$@])(error|danger|negative|critical)(-colou?r|-base|-500|-default)?$/i, 345, 45],
};
const withinHues = (h, from, to) => (from < to ? h >= from && h <= to : h >= from || h <= to);
const MAX_SERIES = 6; // as many as the charts have
const SERIES_HUE_GAP = 30; // degrees between the hues of two chart series
// Paler ones are backgrounds, such as that of a notice; a chart would darken them into
// another color.
const MAX_SERIES_LIGHTNESS = 0.85;
const hueGap = (a, b) => Math.min(Math.abs(a - b) % 360, 360 - (Math.abs(a - b) % 360));

// The colors found beyond those of the palette, for what the palette does not give:
// chart series, the most used first, and the colors of states named as such. They
// are the option `found` of buildSystem, or null when there are none.
export function moreColors(found, palette) {
  const taken = new Set(palette.map(formatHex));
  const vivid = found.filter(({ rgb }) => rgbToOklch(rgb).c >= VIVID);
  const more = {};
  for (const [state, [pattern, from, to]] of Object.entries(STATES)) {
    const named = vivid.find(({ rgb, names }) => names.some((name) => pattern.test(name)) && withinHues(rgbToOklch(rgb).h, from, to));
    if (named) more[state] = named;
  }
  // Charts should not look like a row of alerts: the colors of states go last. Each
  // series has a hue of its own, apart from the vivid colors of the palette and from
  // the other series: four blues make a poor chart, however light or dark.
  const states = new Set(Object.values(more));
  const hues = palette.map(rgbToOklch).filter(({ c }) => c >= VIVID).map(({ h }) => h);
  const series = [];
  for (const color of vivid.filter(({ rgb }) => !taken.has(formatHex(rgb))).sort((a, b) => states.has(a) - states.has(b))) {
    const { l, h } = rgbToOklch(color.rgb);
    if (series.length < MAX_SERIES && l <= MAX_SERIES_LIGHTNESS && hues.every((other) => hueGap(other, h) >= SERIES_HUE_GAP)) {
      series.push(color.rgb);
      hues.push(h);
    }
  }
  for (const state of Object.keys(more)) more[state] = more[state].rgb;
  if (series.length) more.series = series;
  return Object.keys(more).length ? more : null;
}

const lab = ({ rgb }) => {
  const { l, c, h } = rgbToOklch(rgb), angle = h * Math.PI / 180;
  return [l, c * Math.cos(angle), c * Math.sin(angle)];
};
const distance = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

// Colors that can hardly be told apart count as one: the most used of them.
function merge(colors) {
  const groups = [];
  for (const color of colors.toSorted((a, b) => b.weight - a.weight)) {
    const same = groups.find((group) => distance(group, color) < SAME_COLOR);
    if (!same) { groups.push({ ...color, names: [...color.names] }); continue; }
    same.weight += color.weight;
    same.uses += color.uses;
    for (const name of color.names) if (!same.names.includes(name)) same.names.push(name);
  }
  return groups.sort((a, b) => b.weight - a.weight);
}

// Up to three vivid colors, the most used ones that look different, then the page
// background and the text when they are colors of their own and not plain white and
// black, which the palette makes anyway. Without vivid colors, the most used one.
function choose(found) {
  const describe = (color) => ({ color, ...rgbToOklch(color.rgb) });
  const items = found.map(describe);
  const chosen = [];
  const pick = (pool, max) => {
    for (const item of pool) {
      if (chosen.length >= max) return;
      if (chosen.length && item.color.weight < MIN_SCORE * chosen[0].color.weight) return;
      if (chosen.every((other) => distance(other.color, item.color) >= MIN_DISTANCE)) chosen.push(item);
    }
  };
  pick(items.filter(({ c }) => c >= VIVID), MAX_VIVID);
  if (!chosen.length) return found.slice(0, 1).map(({ rgb }) => rgb);
  const plain = (item) => ['#ffffff', '#000000'].includes(formatHex(item.color.rgb));
  const best = chosen[0].color.weight;
  for (const test of [({ l }) => l >= LIGHT, ({ l }) => l <= DARK]) {
    const item = items.find((candidate) => test(candidate) && !chosen.includes(candidate));
    if (item && !plain(item) && item.color.weight >= MIN_SCORE * best && chosen.length < MAX_COLORS
      && chosen.every((other) => distance(other.color, item.color) >= MIN_DISTANCE)) chosen.push(item);
  }
  return chosen.map(({ color }) => color.rgb);
}
