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

const lines = (system, indent) => cssVariables(system).map(([name, rgb]) => `${indent}${name}: ${formatHex(rgb)};\n`).join('');
const block = (selector, system, scheme) => `${selector} {\n${scheme ? `  color-scheme: ${scheme};\n` : ''}${lines(system, '  ')}}\n`;

// The dark version replaces the variables of the light one, so what uses them changes on
// its own. color-scheme does the same for scroll bars and form fields.
const darkRules = (dark) => `
/* Dark: when the system asks for it, or with data-theme="dark" on the html element.
   data-theme="light" keeps it light. */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${lines(dark, '    ')}  }
}
${block(':root[data-theme="dark"]', dark, 'dark')}`;

// Both receive the light version and the dark one.
export const exportCss = (light, dark) => block(':root', light, 'light') + darkRules(dark);

// For Tailwind CSS 4, whose theme is written in CSS, below its @import: classes such as
// bg-primary-fill and text-on-primary-fill, which need no dark: variant.
export const exportTailwind = (light, dark) => block('@theme', light) + darkRules(dark);

// The format of the Design Tokens Community Group, which Style Dictionary and design
// tools read: a group of colors, with sRGB components and the hex code, and the same
// group for the dark version inside another one, as in dark.color.primary.
export function exportTokens(light, dark, name) {
  const round = (value) => Math.round(value * 10000) / 10000;
  const group = (system) => {
    const color = { $type: 'color' };
    for (const [variable, rgb] of cssVariables(system)) {
      color[variable.slice('--color-'.length)] = { $value: { colorSpace: 'srgb', components: [rgb.r, rgb.g, rgb.b].map(round), hex: formatHex(rgb) } };
    }
    return color;
  };
  // One line for each color.
  return `${JSON.stringify({ $description: name, color: group(light), dark: { color: group(dark) } }, null, 2).replace(/\{\s+"colorSpace"[^}]+\}/g, (value) => JSON.stringify(JSON.parse(value)))}\n`;
}
