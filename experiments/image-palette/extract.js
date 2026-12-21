// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds up to five representative colors in an image. Plain JavaScript, without
// randomness: the same image always gives the same colors.
import { formatHex, rgbToOklch } from '../../src/frontend/engine/color.js';

const MAX_COLORS = 5;
const MAX_SAMPLES = 400_000;
// Distances in Oklab, where 0.02 is hardly visible and black to white is 1.
const CELL = 0.025;
const SEED_DISTANCE = 0.07;
const SAME_COLOR = 0.02;
const MIN_DISTANCE = 0.09; // two colors of the result are at least this far apart
const FLAT = 14; // difference per channel, of 255, up to which two pixels are the same area
const EDGE_WEIGHT = 0.08; // a pixel on a contour against one inside an area
const BLEND_WIDTH = 0.05;
const MIN_SHARE = 0.005; // of the content, without the background
const MIN_WEIGHT = 12; // in pixels, so that a speck of dirt is not a color
const MIN_SCORE = 0.09; // against the best color
const NEAR_WHITE = { l: 0.93, c: 0.04 }; // what the engine takes as a page background
const NEAR_WHITE_SHARE = 0.02;
const ALIKE = 0.15; // of two chosen colors closer than this, one can give up its place

const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const toRgb = (code) => ({ r: (code >> 16) / 255, g: (code >> 8 & 255) / 255, b: (code & 255) / 255 });
const chroma = (lab) => Math.hypot(lab[1], lab[2]);

function toLab(code) {
  const { l, c, h } = rgbToOklch(toRgb(code)), angle = h * Math.PI / 180;
  return [l, c * Math.cos(angle), c * Math.sin(angle)];
}

// Pixels are picked, never averaged: averaging neighbors would invent colors that
// are not in the image. Contours count little, because they are mostly blends.
function sample({ data, width, height }) {
  const code = (i) => data[i] << 16 | data[i + 1] << 8 | data[i + 2];
  const near = (i, j) => data[j + 3] >= 250 && Math.abs(data[i] - data[j]) <= FLAT
    && Math.abs(data[i + 1] - data[j + 1]) <= FLAT && Math.abs(data[i + 2] - data[j + 2]) <= FLAT;
  const step = Math.max(1, Math.ceil(Math.sqrt(width * height / MAX_SAMPLES)));
  const margin = Math.max(3, Math.round(Math.min(width, height) * 0.02));
  const colors = new Map();
  let total = 0;
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 250) continue;
    const flat = (x === 0 || near(i, i - 4)) && (x === width - 1 || near(i, i + 4))
      && (y === 0 || near(i, i - width * 4)) && (y === height - 1 || near(i, i + width * 4));
    const weight = flat ? 1 : EDGE_WEIGHT, key = code(i);
    let entry = colors.get(key);
    if (!entry) colors.set(key, entry = { code: key, lab: toLab(key), count: 0, weight: 0, flat: 0, sides: [0, 0, 0, 0], border: 0, at: null });
    entry.count++;
    entry.weight += weight;
    total += weight;
    if (flat) { entry.flat++; entry.at ??= [x, y]; }
    const sides = [x < margin, y < margin, x >= width - margin, y >= height - margin];
    if (sides.includes(true)) entry.border++;
    sides.forEach((on, side) => { if (on) entry.sides[side]++; });
    entry.first ??= [x, y];
  }
  return { colors: [...colors.values()], total };
}

// k-means, starting from the fullest cells of a histogram instead of at random.
function group(colors) {
  const cells = new Map();
  for (const color of colors) {
    const key = color.lab.map((v) => Math.round(v / CELL)).join();
    const cell = cells.get(key) ?? { weight: 0, sum: [0, 0, 0], members: [] };
    cells.set(key, cell);
    cell.weight += color.weight;
    color.lab.forEach((v, i) => { cell.sum[i] += v * color.weight; });
    cell.members.push(color);
  }
  const list = [...cells.values()].sort((a, b) => b.weight - a.weight);
  for (const cell of list) cell.lab = cell.sum.map((v) => v / cell.weight);
  let centers = [];
  for (const { lab } of list) if (centers.length < 32 && centers.every((c) => distance(c, lab) >= SEED_DISTANCE)) centers.push(lab);
  let groups = [];
  for (let round = 0; round < 8; round++) {
    groups = centers.map(() => ({ weight: 0, sum: [0, 0, 0], cells: [] }));
    for (const cell of list) {
      let best = 0;
      centers.forEach((c, i) => { if (distance(c, cell.lab) < distance(centers[best], cell.lab)) best = i; });
      groups[best].weight += cell.weight;
      groups[best].cells.push(cell);
      cell.sum.forEach((v, i) => { groups[best].sum[i] += v; });
    }
    groups = groups.filter(({ weight }) => weight > 0);
    centers = groups.map(({ sum, weight }) => sum.map((v) => v / weight));
  }
  return groups;
}

// The color that stands for a group: an exact one when it is a flat area, or the
// average of the densest part when there is noise, as in a photo or a JPEG.
function represent({ cells, weight }, total) {
  const members = cells.flatMap((cell) => cell.members);
  const top = members.reduce((a, b) => (b.weight > a.weight ? b : a));
  const core = members.filter((m) => distance(m.lab, top.lab) <= SAME_COLOR);
  const coreWeight = core.reduce((sum, m) => sum + m.weight, 0);
  let code = top.code;
  if (top.weight < coreWeight * 0.25) {
    const mean = [16, 8, 0].map((shift) => Math.round(core.reduce((sum, m) => sum + (m.code >> shift & 255) * m.weight, 0) / coreWeight));
    code = mean[0] << 16 | mean[1] << 8 | mean[2];
  }
  const add = (key) => members.reduce((sum, m) => sum + m[key], 0), count = add('count');
  const sides = [0, 1, 2, 3].map((side) => members.reduce((sum, m) => sum + m.sides[side], 0));
  return {
    rgb: toRgb(code), hex: formatHex(toRgb(code)), lab: toLab(code), at: top.at ?? top.first,
    share: weight / total, flat: add('flat') / count,
    // Leftover of a crop: all of it along the edge, but not around the whole image.
    leftover: add('border') / count > 0.85 && sides.some((n) => n < count * 0.05),
  };
}

// The contour between two areas, seen as a color on the line that joins them.
function isBlend(color, others) {
  if (color.flat > 0.35) return false;
  // In thin text the blends can cover more than the color itself, hence the 0.3.
  const ends = others.filter((o) => o !== color && o.share > color.share * 0.3);
  return ends.some((a, i) => ends.slice(i + 1).some((b) => {
    const line = b.lab.map((v, k) => v - a.lab[k]), length = distance(a.lab, b.lab);
    const t = line.reduce((sum, v, k) => sum + v * (color.lab[k] - a.lab[k]), 0) / length ** 2;
    return t > 0 && t < 1 && distance(color.lab, a.lab.map((v, k) => v + line[k] * t)) < BLEND_WIDTH;
  }));
}

// Area counts, but a vivid color weighs more than its area.
const importance = ({ content, lab }) => content ** 0.4 * (0.35 + Math.min(chroma(lab), 0.2) / 0.2);

// A bright white catches the eye by contrast, not by area or vividness, and it makes
// a good page background. It enters if there is room, or in place of one of two
// similar colors; five clearly different ones are left alone.
function addNearWhite(chosen, pool) {
  const isNearWhite = ({ lab }) => lab[0] >= NEAR_WHITE.l && chroma(lab) <= NEAR_WHITE.c;
  if (chosen.some(isNearWhite)) return chosen;
  const white = pool.filter((color) => isNearWhite(color) && color.share >= NEAR_WHITE_SHARE
    && chosen.every((c) => distance(c.lab, color.lab) >= MIN_DISTANCE)).sort((a, b) => b.share - a.share)[0];
  if (!white) return chosen;
  if (chosen.length < MAX_COLORS) return [...chosen, white];
  let closest = ALIKE, out = null;
  chosen.forEach((a, i) => chosen.slice(i + 1).forEach((b) => {
    const gap = distance(a.lab, b.lab);
    if (gap < closest) { closest = gap; out = importance(a) < importance(b) ? a : b; }
  }));
  return out ? [...chosen.filter((c) => c !== out), white] : chosen;
}

export function extractPalette(image) {
  const { colors, total } = sample(image);
  if (!colors.length) return [];
  const all = group(colors).map((g) => represent(g, total)).filter(({ leftover }) => !leftover);
  // On a logo the background covers nearly everything, so the other colors are
  // measured against what is left without it.
  const background = all.find(({ share }) => share > 0.5);
  const rest = all.reduce((sum, color) => sum + (color === background ? 0 : color.share), 0);
  for (const color of all) color.content = color === background || !background ? color.share : color.share / rest;
  const pool = all.filter((color) => color.content >= MIN_SHARE && color.share * total >= MIN_WEIGHT && !isBlend(color, all));
  const chosen = [];
  while (chosen.length < MAX_COLORS) {
    let best = null, bestScore = 0;
    for (const color of pool) {
      const gap = Math.min(1, ...chosen.map((c) => distance(c.lab, color.lab)));
      if (gap < MIN_DISTANCE) continue;
      const score = importance(color) * Math.min(1, gap / 0.2);
      if (score > bestScore) { best = color; bestScore = score; }
    }
    if (!best || (chosen.length && bestScore < MIN_SCORE * importance(chosen[0]))) break;
    chosen.push(best);
  }
  return addNearWhite(chosen, pool);
}
