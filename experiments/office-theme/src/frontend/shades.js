// SPDX-License-Identifier: GPL-3.0-or-later
//
// The lighter and darker shades of a theme color, as each program works them out.
// Colors are '#rrggbb'.
const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const toHex = (values) => '#' + values.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const clamp = (v) => Math.min(1, Math.max(0, v));

function toHsl(hex) {
  const [r, g, b] = channels(hex).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return { h: 0, s: 0, l };
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s: d / (1 - Math.abs(2 * l - 1)), l };
}
function fromHsl({ h, s, l }) {
  const a = s * Math.min(l, 1 - l), at = (n) => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return toHex([at(0), at(8), at(4)].map((v) => v * 255));
}
const lightness = (hex, change) => { const hsl = toHsl(hex); return fromHsl({ ...hsl, l: clamp(change(hsl.l)) }); };

// Shapes, charts and slides: a list of [name, value], applied in order, such as
// ['lumMod', 60000], ['lumOff', 40000]. The colorful SmartArt goes from one accent to
// another with hueOff, in 60,000ths of a degree, and satOff.
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const curved = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const light = (hex, change) => toHex(channels(hex).map((v) => curved(change(linear(v / 255))) * 255));
const HSL_CHANGES = {
  lumMod: (hsl, part) => ({ ...hsl, l: clamp(hsl.l * part) }),
  lumOff: (hsl, part) => ({ ...hsl, l: clamp(hsl.l + part) }),
  satMod: (hsl, part) => ({ ...hsl, s: clamp(hsl.s * part) }),
  satOff: (hsl, part) => ({ ...hsl, s: clamp(hsl.s + part) }),
  hueOff: (hsl, part) => ({ ...hsl, h: (((hsl.h + part / 216) % 1) + 1) % 1 }), // a turn is 21,600,000
};
export function drawingShade(hex, changes) {
  let hsl = null; // kept between changes, so as not to round at each one
  for (const [name, value] of changes) {
    const part = value / 100000;
    if (HSL_CHANGES[name]) { hsl = HSL_CHANGES[name](hsl ?? toHsl(hex), part); continue; }
    if (name !== 'shade' && name !== 'tint') continue;
    if (hsl) { hex = fromHsl(hsl); hsl = null; }
    hex = light(hex, name === 'shade' ? (v) => v * part : (v) => v * part + 1 - part);
  }
  return hsl ? fromHsl(hsl) : hex;
}

// Word: tint and shade are two hexadecimal digits. `written` is the color that Word
// saved beside them, exact unless the theme was changed by another program.
export function wordShade(hex, { tint, shade }, written) {
  const part = parseInt(tint ?? shade ?? 'ff', 16) / 255;
  const own = tint ? lightness(hex, (l) => l * part + 1 - part) : shade ? lightness(hex, (l) => l * part) : hex;
  return written && channels(own).every((v, i) => Math.abs(v - channels(written)[i]) <= 3) ? written : own;
}

// Excel: a tint from -1 to 1. It works with whole numbers from 0 to 240, as old Windows
// programs do, so the exact formula would often be one unit away.
export function excelShade(hex, tint) {
  if (!tint) return hex;
  const M = 240, int = Math.trunc, [r, g, b] = channels(hex), max = Math.max(r, g, b), min = Math.min(r, g, b), sum = max + min, d = max - min;
  let h = 160, s = 0, l = int((sum * M + 255) / 510);
  if (d) {
    s = l <= M / 2 ? int((d * M + int(sum / 2)) / sum) : int((d * M + int((510 - sum) / 2)) / (510 - sum));
    const [dr, dg, db] = [r, g, b].map((v) => int(((max - v) * (M / 6) + int(d / 2)) / d));
    h = (r === max ? db - dg : g === max ? M / 3 + dr - db : 2 * M / 3 + dg - dr);
    h = (h + M) % M;
  }
  l = int(tint < 0 ? l * (1 + tint) : l * (1 - tint) + M * tint);
  if (!s) return toHex([l, l, l].map((v) => int(v * 255 / M)));
  const high = l <= M / 2 ? int((l * (M + s) + M / 2) / M) : l + s - int((l * s + M / 2) / M), low = 2 * l - high;
  const at = (hue) => {
    hue = (hue + M) % M;
    const v = hue < M / 6 ? low + int(((high - low) * hue + M / 12) / (M / 6)) : hue < M / 2 ? high
      : hue < 2 * M / 3 ? low + int(((high - low) * (2 * M / 3 - hue) + M / 12) / (M / 6)) : low;
    return int((v * 255 + M / 2) / M);
  };
  return toHex([at(h + M / 3), at(h), at(h - M / 3)]);
}

// 'accent2 lighter', to tell a shade from its theme color
export const shadeName = (from, base, hex) => (base === hex ? from : `${from} ${toHsl(hex).l > toHsl(base).l ? 'lighter' : 'darker'}`);
