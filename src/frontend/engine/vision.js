// SPDX-License-Identifier: GPL-3.0-or-later
//
// Color-blindness simulation, and whether colors can be told apart.
import { fromLinear, rgbToOklch, toLinear } from './color.js';

// Machado, Oliveira and Fernandes (2009), full severity, for linear RGB.
// https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
const MATRICES = {
  // no red cones
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  // no green cones, the most common kind together with its milder form
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881],
  ],
  // no blue cones, rare
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900],
  ],
};

export const DEFICIENCIES = Object.keys(MATRICES);

// Smallest distance at which two chart colors are told apart without effort.
// Chosen by measuring known palettes: for the two common deficiencies, those made
// for color-blind people (Okabe-Ito, Tol, IBM) stay above 0.075, while Office 2013,
// Tableau 10 and a plain red/green pair fall to 0.046 or less. Tritanopia is rare
// and even those careful palettes reach only 0.033, so it asks for less.
export const MIN_DISTANCE = { normal: 0.07, protanopia: 0.07, deuteranopia: 0.07, tritanopia: 0.03 };

// How a color looks to someone with the given deficiency.
export function simulate(rgb, deficiency) {
  const matrix = MATRICES[deficiency];
  if (!matrix) throw new RangeError('unknown deficiency: ' + deficiency);
  const linear = [toLinear(rgb.r), toLinear(rgb.g), toLinear(rgb.b)];
  const [r, g, b] = matrix.map((row) => {
    const v = row.reduce((sum, weight, i) => sum + weight * linear[i], 0);
    return fromLinear(Math.min(1, Math.max(0, v)));
  });
  return { r, g, b };
}

function toOklab(rgb) {
  const { l, c, h } = rgbToOklch(rgb), angle = h * Math.PI / 180;
  return [l, c * Math.cos(angle), c * Math.sin(angle)];
}
const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

// Perceived difference: straight-line distance in Oklab. Black to white is 1.
export const colorDistance = (a, b) => apart(toOklab(a), toOklab(b));

// Oklab position of a color in each kind of vision. Choosing chart colors compares
// the same ones over and over, so it is kept for as long as the color object lives.
const seen = new WeakMap();
function positions(rgb) {
  if (!seen.has(rgb)) {
    seen.set(rgb, Object.keys(MIN_DISTANCE).map((vision) => toOklab(vision === 'normal' ? rgb : simulate(rgb, vision))));
  }
  return seen.get(rgb);
}

// How well two colors can be told apart in the least favorable case:
// { distance, vision, margin }. A margin of 1 is just enough.
export function comparePair(a, b) {
  const p = positions(a), q = positions(b);
  let worst = null;
  Object.entries(MIN_DISTANCE).forEach(([vision, minimum], i) => {
    const distance = apart(p[i], q[i]), margin = distance / minimum;
    if (!worst || margin < worst.margin) worst = { distance, vision, margin };
  });
  return worst;
}

// The two colors of a palette that are hardest to tell apart:
// { distance, vision, margin, pair: [i, j], distinct }. Returns null below two colors.
export function closestPair(colors) {
  let worst = null;
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) {
    const found = comparePair(colors[i], colors[j]);
    if (!worst || found.margin < worst.margin) worst = { ...found, pair: [i, j], distinct: found.margin >= 1 };
  }
  return worst;
}
