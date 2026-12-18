// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports a color system as CSS custom properties.
import { formatHex } from './color.js';

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());

// [name, rgb] pairs, such as ['--color-text-muted', rgb]. Roles first, then charts.
export function cssVariables({ roles, charts }) {
  return [
    ...Object.entries(roles).map(([role, rgb]) => [`--color-${kebab(role)}`, rgb]),
    ...charts.map((rgb, i) => [`--color-chart-${i + 1}`, rgb]),
  ];
}

export function exportCss(system) {
  return `:root {\n${cssVariables(system).map(([name, rgb]) => `  ${name}: ${formatHex(rgb)};`).join('\n')}\n}\n`;
}
