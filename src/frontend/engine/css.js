// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports a color system for the web: CSS custom properties, a Tailwind theme and
// design tokens. All three have the same colors, with the same names.
import { formatHex } from './color.js';

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());

// [name, rgb] pairs, such as ['--color-text-muted', rgb]. Roles first, then charts.
export function cssVariables({ roles, charts }) {
  return [
    ...Object.entries(roles).map(([role, rgb]) => [`--color-${kebab(role)}`, rgb]),
    ...charts.map((rgb, i) => [`--color-chart-${i + 1}`, rgb]),
  ];
}

const block = (selector, system) => `${selector} {\n${cssVariables(system).map(([name, rgb]) => `  ${name}: ${formatHex(rgb)};`).join('\n')}\n}\n`;

export const exportCss = (system) => block(':root', system);

// For Tailwind CSS 4, whose theme is written in CSS, below its @import: classes such as
// bg-primary-fill and text-on-primary-fill.
export const exportTailwind = (system) => block('@theme', system);

// The format of the Design Tokens Community Group, which Style Dictionary and design
// tools read: one group of colors, with sRGB components and the hex code.
export function exportTokens(system, name) {
  const round = (value) => Math.round(value * 10000) / 10000;
  const color = { $type: 'color' };
  for (const [variable, rgb] of cssVariables(system)) {
    color[variable.slice('--color-'.length)] = { $value: { colorSpace: 'srgb', components: [rgb.r, rgb.g, rgb.b].map(round), hex: formatHex(rgb) } };
  }
  // One line for each color.
  return `${JSON.stringify({ $description: name, color }, null, 2).replace(/\{\s+"colorSpace"[^}]+\}/g, (value) => JSON.stringify(JSON.parse(value)))}\n`;
}
