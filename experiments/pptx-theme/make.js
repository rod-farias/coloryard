// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes out/*.pptx from real Coloryard palettes. Run: node make.js
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { parsePalette } from '../../src/frontend/engine/palette.js';
import { formatHex } from '../../src/frontend/engine/color.js';
import { buildPptx, SLOTS } from './pptx.js';

// A blue that is easy to read, and a yellow, whose fills need dark text.
const STARTS = [['blue', '#2a6f97'], ['yellow', '#f2c14e']];

const step = (scale, n) => scale.steps.find(({ step }) => step === n).rgb;

// The mapping proposed for the export.
export function themeColors({ roles, charts, scales }) {
  const colors = {
    dk1: roles.text, lt1: roles.background, dk2: step(scales.primary, 800), lt2: roles.surface,
    ...Object.fromEntries(charts.map((rgb, i) => [`accent${i + 1}`, rgb])),
    hlink: roles.link, folHlink: roles.onAccentSoft,
  };
  return Object.fromEntries(SLOTS.map((slot) => [slot, formatHex(colors[slot])]));
}

const folder = new URL('./out/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const [label, start] of STARTS) {
  const [faithful] = buildProposals(parsePalette(start));
  const colors = themeColors(faithful.system);
  writeFileSync(new URL(`coloryard-${label}.pptx`, folder), buildPptx(`Coloryard test ${label}`, colors));
  console.log(label, Object.entries(colors).map(([slot, color]) => `${slot} ${color}`).join(', '));
}
