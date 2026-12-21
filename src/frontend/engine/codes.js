// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways to write a color in different programs: writes them all and reads any.
import { fitToGamut, formatHex, formatHsl, formatOklch, formatRgb, oklchToRgb, parseColor, parseHex, rgbToHsl, rgbToOklch } from './color.js';
import { findNamed } from './named-colors.js';

const channels = (rgb) => [1, 3, 5].map((i) => parseInt(formatHex(rgb).slice(i, i + 2), 16));
const upper = (rgb) => formatHex(rgb).slice(1).toUpperCase();
const reversed = (digits) => digits.match(/../g).reverse().join('');
const fromBytes = (bytes) => (bytes.every((v) => v <= 255) ? { r: bytes[0] / 255, g: bytes[1] / 255, b: bytes[2] / 255 } : null);

// Without the color profile of the printer, a CMYK value is only an approximation.
function formatCmyk(rgb) {
  const [r, g, b] = channels(rgb).map((v) => v / 255), light = Math.max(r, g, b);
  const parts = light === 0 ? [0, 0, 0, 1] : [...[r, g, b].map((v) => 1 - v / light), 1 - light];
  return `cmyk(${parts.map((v) => `${Math.round(v * 100)}%`).join(' ')})`;
}

// `write` receives a color with an exact HEX value. All of them give that value back
// when read, except the approximate one.
export const FORMATS = [
  { id: 'hex', write: formatHex },
  { id: 'rgb', write: formatRgb },
  { id: 'hsl', write: (rgb) => formatHsl(rgbToHsl(rgb)) },
  { id: 'oklch', write: (rgb) => formatOklch(rgbToOklch(rgb)) },
  { id: 'csharp', write: (rgb) => `Color.FromArgb(${channels(rgb).join(', ')})` },
  { id: 'xaml', write: (rgb) => `#FF${upper(rgb)}` },
  { id: 'win32', write: (rgb) => `0x00${reversed(upper(rgb))}` }, // COLORREF: blue, green, red
  { id: 'cmyk', write: formatCmyk, approximate: true },
];

const READERS = [
  // Color.FromArgb(31, 78, 158), also with a solid alpha before, and Color.FromRgb of WPF.
  ['csharp', /^(?:[\w.]+\.)?from(?:argb|rgb)\(\s*(?:255\s*,\s*(?=\d+\s*,\s*\d+\s*,))?(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i, (...parts) => fromBytes(parts.map(Number))],
  // Color.Navy, Colors.Navy of WPF, Brushes.Navy.
  ['name', /^(?:[\w.]+\.)?(?:color|colors|brushes)\.([a-z]+)$/i, (name) => findNamed(name)?.rgb],
  // Eight digits with # are of XAML, with a solid alpha first, or of CSS, with it last.
  ['xaml', /^#ff([0-9a-f]{6})$/i, parseHex],
  ['hex', /^#([0-9a-f]{6})ff$/i, parseHex],
  // Win32, and &H of Visual Basic, start with blue. 0xFF... and six digits, with red.
  ['win32', /^(?:0x|&h)00([0-9a-f]{6})&?$/i, (digits) => parseHex(reversed(digits))],
  ['win32', /^&h([0-9a-f]{6})&?$/i, (digits) => parseHex(reversed(digits))],
  ['hex', /^0x(?:ff)?([0-9a-f]{6})$/i, parseHex],
  ['cmyk', /^cmyk\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?\s*\)$/i, (...parts) => {
    const [c, m, y, k] = parts.map((v) => Number(v) / 100);
    return [c, m, y, k].every((v) => v <= 1) ? { r: (1 - c) * (1 - k), g: (1 - m) * (1 - k), b: (1 - y) * (1 - k) } : null;
  }],
  ['rgb', /^(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})$/, (...parts) => fromBytes(parts.map(Number))],
];

// Reads one color in any of those formats, or by its name in CSS or .NET. Returns
// { rgb, format }, with an exact HEX value and the id of the format, or 'name'; or null
// when it is not an opaque color.
export function readCode(text) {
  const input = text.trim().replace(/;$/, '').trim();
  const found = (rgb, format) => rgb && { rgb: parseHex(formatHex(oklchToRgb(fitToGamut(rgbToOklch(rgb))))), format };
  for (const [format, pattern, read] of READERS) {
    const match = pattern.exec(input);
    if (match) return found(read(...match.slice(1)), format) ?? null;
  }
  const named = findNamed(input);
  if (named && /^[a-z\s-]+$/i.test(input)) return { rgb: named.rgb, format: 'name' };
  // A solid alpha changes nothing.
  const rgb = parseColor(input.replace(/^((?:rgb|hsl)a?\(|oklch\()(.*?)\s*[,/]\s*(?:1(?:\.0+)?|100%)\s*\)$/i, (all, name, rest) => (rest.split(/\s*,\s*|\s+/).length === 3 ? `${name}${rest})` : all)));
  return found(rgb, /^(rgb|hsl|oklch)/i.exec(input)?.[1].toLowerCase() ?? 'hex') ?? null;
}
