// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports a color system as a sheet of swatches in SVG, with their names and codes, to
// open or insert in any program. It is painted with its own background and text colors.
import { formatHex } from './color.js';

const WIDTH = 1200, MARGIN = 56, GAP = 24, COLUMNS = 6, SWATCH = 100;
const COLUMN = (WIDTH - 2 * MARGIN - (COLUMNS - 1) * GAP) / COLUMNS;
const LABELS = 76; // below each swatch: name, HEX and RGB
const SANS = 'system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, sans-serif';
const MONO = 'ui-monospace, Consolas, Menlo, DejaVu Sans Mono, monospace';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rgbText = (rgb) => `RGB ${[rgb.r, rgb.g, rgb.b].map((value) => Math.round(value * 255)).join(' ')}`;

// names: { title, subtitle, colors, charts, roles, chart }, where roles are role -> name
// in the order to show, and chart is a text with {n}.
export function exportSvg({ roles, charts }, names) {
  const ink = formatHex(roles.text), muted = formatHex(roles.textMuted), line = formatHex(roles.border);
  const parts = [];
  let y = MARGIN;
  const text = (x, top, size, value, { weight = 400, color = ink, font = SANS } = {}) =>
    parts.push(`<text x="${x}" y="${top}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${color}">${escape(value)}</text>`);

  text(MARGIN, y + 30, 32, names.title, { weight: 700 });
  text(MARGIN, y + 60, 16, names.subtitle, { color: muted });
  y += 100;
  const section = (heading, swatches) => {
    text(MARGIN, y + 20, 20, heading, { weight: 600 });
    y += 40;
    swatches.forEach(([name, rgb], i) => {
      const x = MARGIN + (i % COLUMNS) * (COLUMN + GAP), top = y + Math.floor(i / COLUMNS) * (SWATCH + LABELS + GAP);
      parts.push(`<rect x="${x + 0.5}" y="${top + 0.5}" width="${COLUMN - 1}" height="${SWATCH - 1}" rx="10" fill="${formatHex(rgb)}" stroke="${line}"/>`);
      text(x, top + SWATCH + 26, 16, name, { weight: 600 });
      text(x, top + SWATCH + 48, 14, formatHex(rgb), { font: MONO });
      text(x, top + SWATCH + 68, 13, rgbText(rgb), { color: muted, font: MONO });
    });
    y += Math.ceil(swatches.length / COLUMNS) * (SWATCH + LABELS + GAP) + 16;
  };
  section(names.colors, Object.entries(names.roles).map(([role, name]) => [name, roles[role]]));
  section(names.charts, charts.map((rgb, i) => [names.chart.replace('{n}', i + 1), rgb]));
  const height = y - GAP - 16 + MARGIN;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">
<title>${escape(names.title)}</title>
<rect width="100%" height="100%" fill="${formatHex(roles.background)}"/>
${parts.join('\n')}
</svg>
`;
}
