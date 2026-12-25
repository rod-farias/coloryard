// SPDX-License-Identifier: GPL-3.0-or-later
//
// How much each color of an Office file is used. A color is { hex, from }, where from is
// a slot of the theme, such as 'accent2' or 'accent2 lighter', or 'direct'.
import { shadeName } from './shades.js';

// What a use is worth, as in style sheets: areas more than text, and text more than lines.
export const FILL = 3, TEXT = 2, LINE = 1;
// The highlighter marks a review more often than a design: less than the text.
export const MARK = 1.5;

export class Count {
  colors = new Map();
  add(color, weight, kind, uses = 1) {
    if (!color?.hex) return;
    if (!this.colors.has(color.hex)) this.colors.set(color.hex, { hex: color.hex, weight: 0, uses: 0, kinds: [], from: [] });
    const entry = this.colors.get(color.hex);
    entry.weight += weight;
    entry.uses += uses;
    if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
    if (!entry.from.includes(color.from)) entry.from.push(color.from);
  }
  // Several colors for one use, as in a gradient, share its weight.
  addAll(colors, weight, kind) { for (const color of colors) this.add(color, weight / colors.length, kind); }
}
export const shaded = (color, change) => { const hex = change(color.hex); return { hex, from: shadeName(color.from, color.hex, hex) }; };
export const direct = (hex) => (hex ? { hex, from: 'direct' } : null);
