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

// Perceived difference: straight-line distance in Oklab. Black to white is 1.
export function colorDistance(a, b) {
  const [p, q] = [a, b].map((rgb) => {
    const { l, c, h } = rgbToOklch(rgb), angle = h * Math.PI / 180;
    return [l, c * Math.cos(angle), c * Math.sin(angle)];
  });
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

// The two colors that are hardest to tell apart, over normal vision and every
// deficiency, each measured against its own minimum:
// { distance, pair: [i, j], vision, distinct }. Returns null below two colors.
export function closestPair(colors) {
  let worst = null, worstMargin = Infinity;
  for (const [vision, minimum] of Object.entries(MIN_DISTANCE)) {
    const seen = vision === 'normal' ? colors : colors.map((rgb) => simulate(rgb, vision));
    for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) {
      const distance = colorDistance(seen[i], seen[j]), margin = distance / minimum;
      if (margin >= worstMargin) continue;
      worstMargin = margin;
      worst = { distance, pair: [i, j], vision, distinct: margin >= 1 };
    }
  }
  return worst;
}
