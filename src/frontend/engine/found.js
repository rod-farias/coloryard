// SPDX-License-Identifier: GPL-3.0-or-later
//
// Of the colors found in a file, { rgb, weight, uses, names, slot }, which ones make its
// palette. For style sheets and Office files.
import { formatHex, rgbToOklch } from './color.js';
import { MAX_COLORS } from './palette.js';

// Distances in Oklab, as in image.js: 0.02 is hardly visible.
const SAME_COLOR = 0.02;
export const MIN_DISTANCE = 0.09; // two chosen colors are at least this far apart
const MIN_SCORE = 0.15; // against the best color, for one more to be chosen
const MAX_COMPARED = 1000; // colors compared with each other, as the time grows with their square
export const VIVID = 0.04; // chroma from which a color is not a gray
const MAX_VIVID = 3; // vivid colors chosen at first; 2 or 3 are enough for a palette
export const LIGHT = 0.93, DARK = 0.36; // lightness of a page background and of text

const lab = ({ rgb }) => {
  const { l, c, h } = rgbToOklch(rgb), angle = h * Math.PI / 180;
  return [l, c * Math.cos(angle), c * Math.sin(angle)];
};
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const distance = (a, b) => gap(lab(a), lab(b));

// Thrown for a file that cannot be read for a reason that the person can solve: 'old',
// 'protected' or 'large', the names of its message in the locales.
export class SourceError extends Error {
  constructor(reason) { super(reason); this.reason = reason; }
}

// Colors that can hardly be told apart count as one: the most used of them.
// With more than MAX_COMPARED, the least used are left out.
export function merge(colors) {
  const groups = [], places = []; // places: the lab of each group
  for (const color of colors.toSorted((a, b) => b.weight - a.weight).slice(0, MAX_COMPARED)) {
    const place = lab(color), same = groups[places.findIndex((other) => gap(other, place) < SAME_COLOR)];
    if (!same) { groups.push({ ...color, names: [...color.names] }); places.push(place); continue; }
    same.weight += color.weight;
    same.uses += color.uses;
    for (const name of color.names) if (!same.names.includes(name)) same.names.push(name);
  }
  return groups.sort((a, b) => b.weight - a.weight);
}

const isApart = (a, b) => distance(a, b) >= MIN_DISTANCE && !(a.slot && a.slot === b.slot);

// Up to three vivid colors, the most used ones that look different, then the page
// background and the text when they are colors of their own and not plain white and
// black, which the palette makes anyway. Without vivid colors, the most used one. Of the
// shades of one theme color, those with the same `slot`, only the most used.
export function choose(found) {
  const describe = (color) => ({ color, ...rgbToOklch(color.rgb) });
  const items = found.map(describe);
  const chosen = [];
  const pick = (pool, max) => {
    for (const item of pool) {
      if (chosen.length >= max) return;
      if (chosen.length && item.color.weight < MIN_SCORE * chosen[0].color.weight) return;
      if (chosen.every((other) => isApart(other.color, item.color))) chosen.push(item);
    }
  };
  pick(items.filter(({ c }) => c >= VIVID), MAX_VIVID);
  if (!chosen.length) return found.slice(0, 1).map(({ rgb }) => rgb);
  const plain = (item) => ['#ffffff', '#000000'].includes(formatHex(item.color.rgb));
  const best = chosen[0].color.weight;
  for (const test of [({ l }) => l >= LIGHT, ({ l }) => l <= DARK]) {
    const item = items.find((candidate) => test(candidate) && !chosen.includes(candidate));
    if (item && !plain(item) && item.color.weight >= MIN_SCORE * best && chosen.length < MAX_COLORS
      && chosen.every((other) => isApart(other.color, item.color))) chosen.push(item);
  }
  return chosen.map(({ color }) => color.rgb);
}
