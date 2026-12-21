// SPDX-License-Identifier: GPL-3.0-or-later
//
// Color conversion. Colors are plain objects and always opaque:
//   rgb    { r, g, b }  sRGB, 0 to 1; outside that range the screen cannot show it
//   hsl    { h, s, l }  h in degrees, s and l from 0 to 1
//   oklch  { l, c, h }  l from 0 to 1, c from 0 (gray) to about 0.32 in sRGB, h in degrees
// Grays have no hue; they get h = 0.

const GRAY_CHROMA = 1e-5; // below this, chroma is only rounding noise
// The published Oklab matrices are not exact inverses: an sRGB color can come back
// up to 1.7e-6 outside the range. This is still far below one HEX step (4e-3).
const GAMUT_TOLERANCE = 1e-5;

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const wrapHue = (h) => ((h % 360) + 360) % 360;

// --- RGB and HSL

export function rgbToHsl({ r, g, b }) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), range = max - min;
  const l = (max + min) / 2;
  if (range === 0) return { h: 0, s: 0, l };
  const s = range / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = (g - b) / range;
  else if (max === g) h = (b - r) / range + 2;
  else h = (r - g) / range + 4;
  return { h: wrapHue(h * 60), s, l };
}

export function hslToRgb({ h, s, l }) {
  const a = s * Math.min(l, 1 - l);
  const channel = (n) => {
    const k = (n + wrapHue(h) / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return { r: channel(0), g: channel(8), b: channel(4) };
}

// As in most color pickers: { h, s, v }, with v as brightness from 0 (black) to 1.
export function rgbToHsv(rgb) {
  const v = Math.max(rgb.r, rgb.g, rgb.b), range = v - Math.min(rgb.r, rgb.g, rgb.b);
  return { h: rgbToHsl(rgb).h, s: v === 0 ? 0 : range / v, v };
}

export function hsvToRgb({ h, s, v }) {
  const l = v * (1 - s / 2), side = Math.min(l, 1 - l);
  return hslToRgb({ h, s: side === 0 ? 0 : (v - l) / side, l });
}

// --- RGB and OKLCH (Björn Ottosson's Oklab, https://bottosson.github.io/posts/oklab/)

// sRGB transfer function, mirrored for negative values so that colors outside
// the gamut survive a round trip.
export function toLinear(v) {
  const a = Math.abs(v);
  return a <= 0.04045 ? v / 12.92 : Math.sign(v) * ((a + 0.055) / 1.055) ** 2.4;
}

export function fromLinear(v) {
  const a = Math.abs(v);
  return a <= 0.0031308 ? v * 12.92 : Math.sign(v) * (1.055 * a ** (1 / 2.4) - 0.055);
}

export function rgbToOklch(rgb) {
  const r = toLinear(rgb.r), g = toLinear(rgb.g), b = toLinear(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const c = Math.hypot(A, B);
  if (c < GRAY_CHROMA) return { l: L, c: 0, h: 0 };
  return { l: L, c, h: wrapHue(Math.atan2(B, A) * 180 / Math.PI) };
}

// The result may be outside 0..1. Use fitToGamut first to get a color that exists on screen.
export function oklchToRgb({ l: L, c, h }) {
  const A = c * Math.cos(h * Math.PI / 180), B = c * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  };
}

// --- Gamut

export function inGamut({ r, g, b }) {
  return [r, g, b].every((v) => v >= -GAMUT_TOLERANCE && v <= 1 + GAMUT_TOLERANCE);
}

// Nearest displayable color with the same lightness and hue: only chroma is
// reduced, so a scale keeps its steps and a color does not shift to another hue.
export function fitToGamut({ l, c, h }) {
  if (l <= 0) return { l: 0, c: 0, h: 0 };
  if (l >= 1) return { l: 1, c: 0, h: 0 };
  if (inGamut(oklchToRgb({ l, c, h }))) return { l, c, h };
  let low = 0, high = c;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (inGamut(oklchToRgb({ l, c: middle, h }))) low = middle; else high = middle;
  }
  return { l, c: low, h };
}

// --- Text

const byte = (v) => Math.round(clamp(v) * 255);
// Fixed decimals without trailing zeros or "-0".
const decimals = (v, n) => String(Number(v.toFixed(n)) + 0);
// Rounding 359.99 up must give 0, not 360.
const hueText = (h, n) => decimals(Number(h.toFixed(n)) % 360, n);

export function formatHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => byte(v).toString(16).padStart(2, '0')).join('');
}

export function formatRgb({ r, g, b }) {
  return `rgb(${byte(r)} ${byte(g)} ${byte(b)})`;
}

export function formatHsl({ h, s, l }) {
  return `hsl(${hueText(h, 1)} ${decimals(s * 100, 1)}% ${decimals(l * 100, 1)}%)`;
}

// Five decimals: with four, some colors come back one step off.
export function formatOklch({ l, c, h }) {
  return `oklch(${decimals(l, 5)} ${decimals(c, 5)} ${hueText(h, 2)})`;
}

export function parseHex(text) {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())?.[1];
  if (!digits) return null;
  const pairs = digits.length === 3 ? [...digits].map((d) => d + d) : digits.match(/../g);
  const [r, g, b] = pairs.map((pair) => parseInt(pair, 16) / 255);
  return { r, g, b };
}

// Number with an optional unit. `percentOf` is the value that 100% stands for.
function parseNumber(text, percentOf) {
  const [, number, unit] = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$/i.exec(text) ?? [];
  if (number === undefined) return NaN;
  if (unit === '%') return percentOf === undefined ? NaN : Number(number) / 100 * percentOf;
  return unit && percentOf !== undefined ? NaN : Number(number);
}

// Reads HEX and the CSS functions rgb(), hsl() and oklch(), with spaces or commas.
// Returns rgb, possibly out of gamut for oklch(), or null if the text is not an
// opaque color in one of those formats.
export function parseColor(text) {
  const input = text.trim();
  const call = /^(rgba?|hsla?|oklch)\(\s*([^()]*?)\s*\)$/i.exec(input);
  if (!call) return parseHex(input);
  const parts = call[2].split(/\s*,\s*|\s+/);
  if (parts.length !== 3) return null;
  const name = call[1].toLowerCase().replace(/a$/, '');
  if (name === 'rgb') {
    const [r, g, b] = parts.map((p) => clamp(parseNumber(p, 255) / 255));
    return [r, g, b].some(Number.isNaN) ? null : { r, g, b };
  }
  if (name === 'hsl') {
    const h = parseNumber(parts[0]);
    const [s, l] = parts.slice(1).map((p) => clamp(parseNumber(p.endsWith('%') ? p : p + '%', 1)));
    return [h, s, l].some(Number.isNaN) ? null : hslToRgb({ h: wrapHue(h), s, l });
  }
  const l = clamp(parseNumber(parts[0], 1)), c = Math.max(0, parseNumber(parts[1], 0.4)), h = parseNumber(parts[2]);
  return [l, c, h].some(Number.isNaN) ? null : oklchToRgb({ l, c, h: wrapHue(h) });
}
