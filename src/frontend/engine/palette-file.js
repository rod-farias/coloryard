// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads the palettes of other programs: .gpl of GIMP, Inkscape and Krita; .ase of Adobe
// programs and Affinity; .soc of LibreOffice; and design tokens in .json. They are told
// apart by what they hold, not by the end of their name.
import { printedToRgb } from './cmyk.js';
import { fitToGamut, formatHex, fromLinear, hslToRgb, inGamut, oklchToRgb, parseColor, parseHex, rgbToOklch } from './color.js';
import { DARK, LIGHT, MIN_DISTANCE, SourceError, VIVID, distance } from './found.js';
import { attributes } from './office/xml.js';
import { MAX_COLORS } from './palette.js';
import { MAX_SIZE } from './stylesheet.js';

const CODE = /^#[0-9a-f]{3,8}$/i; // a name that only repeats the color
export const MAX_FOUND = 1000; // colors shown; the rest is left out
const MAX_VIVID = 3; // vivid colors chosen when there are more than MAX_COLORS
const STRONG = 0.4; // of the greatest chroma of the palette, to be chosen before paler ones
const MIDDLE = [0.4, 0.8]; // lightness of those that are neither pale nor nearly black

// As the screen can show it, with an exact HEX value.
const visible = (rgb) => parseHex(formatHex(inGamut(rgb) ? rgb : oklchToRgb(fitToGamut(rgbToOklch(rgb)))));

// --- Formats. Each one gives a list of { rgb, name, approximate }, in the order of the file.

const BYTE = String.raw`\s+(\d{1,3})`;
const GPL_LINE = new RegExp(`^${BYTE}${BYTE}${BYTE}(?:\\s+(.*))?$`);

function readGpl(text) {
  const lines = text.split(/\r\n?|\n/), hasAlpha = lines.some((line) => /^Channels:\s*RGBA/i.test(line));
  return lines.flatMap((line) => {
    const [, r, g, b, rest = ''] = GPL_LINE.exec(` ${line}`) ?? [];
    if (r === undefined || Math.max(r, g, b) > 255) return [];
    const [, alpha, name] = (hasAlpha && /^(\d{1,3})(?:\s+(.*))?$/.exec(rest)) || [null, '255', rest];
    if (alpha !== '255') return [];
    return [{ rgb: { r: r / 255, g: g / 255, b: b / 255 }, name: !name || name === 'Untitled' ? '' : name }];
  });
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (text) => text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/gi, (all, hex, decimal, name) => {
  if (name) return ENTITIES[name.toLowerCase()];
  const code = hex ? parseInt(hex, 16) : Number(decimal);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});

const readSoc = (text) => [...text.matchAll(/<draw:color\s([^>]*)>/g)].map(([, tag]) => attributes(tag))
  .map((found) => ({ rgb: parseHex(found['draw:color'] ?? ''), name: unescape(found['draw:name'] ?? '') }));

// CIE Lab, with the white of paper (D50), as Adobe programs and CSS write it.
function labToRgb(l, a, b) {
  const y = (l + 16) / 116, x = y + a / 500, z = y - b / 200;
  const cube = (v) => (v > 6 / 29 ? v ** 3 : (v - 4 / 29) * 3 * (6 / 29) ** 2);
  const X = 0.96422 * cube(x), Y = cube(y), Z = 0.82521 * cube(z);
  return {
    r: fromLinear(3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z),
    g: fromLinear(-0.9787684 * X + 1.9161415 * Y + 0.0334540 * Z),
    b: fromLinear(0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z),
  };
}

const ASE_COLOR = 0x0001;
const ASE_MODELS = {
  'RGB ': [3, (r, g, b) => ({ r, g, b })],
  // Closer to print than the plain conversion of codes.js, which has to work both ways.
  CMYK: [4, printedToRgb],
  'LAB ': [3, (l, a, b) => labToRgb(l * 100, a, b)],
  GRAY: [1, (v) => ({ r: v, g: v, b: v })],
};

function readAse(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), colors = [];
  let at = 12;
  for (let left = view.getUint32(8); left > 0; left--) {
    const type = view.getUint16(at), next = at + 6 + view.getUint32(at + 2);
    if (type === ASE_COLOR) {
      const units = view.getUint16(at + 6);
      const name = new TextDecoder('utf-16be').decode(bytes.subarray(at + 8, at + 8 + units * 2)).replace(/\0+$/, '');
      const start = at + 8 + units * 2, model = String.fromCharCode(...bytes.subarray(start, start + 4)).toUpperCase();
      const [size, convert] = ASE_MODELS[model] ?? [];
      if (convert) {
        const rgb = convert(...Array.from({ length: size }, (_, i) => view.getFloat32(start + 4 + i * 4)));
        colors.push({ rgb, name, approximate: model === 'CMYK' });
      }
    }
    at = next;
  }
  return colors;
}

// The value of a token as rgb, or null: a color object, or a text in older files.
const SPACES = {
  srgb: (r, g, b) => ({ r, g, b }),
  'srgb-linear': (...linear) => { const [r, g, b] = linear.map(fromLinear); return { r, g, b }; },
  hsl: (h, s, l) => hslToRgb({ h, s: s / 100, l: l / 100 }),
  oklch: (l, c, h) => oklchToRgb({ l, c, h }),
  lab: labToRgb,
};
function tokenColor(value) {
  if (typeof value === 'string') return parseColor(value.replace(/^(#[0-9a-f]{6})ff$/i, '$1'));
  if (!value || typeof value !== 'object' || (value.alpha ?? 1) !== 1) return null;
  const { colorSpace, components, hex } = value;
  const convert = Object.hasOwn(SPACES, colorSpace ?? '') && SPACES[colorSpace];
  if (convert && Array.isArray(components) && components.length === 3) return convert(...components.map((v) => (v === 'none' ? 0 : v)));
  return typeof hex === 'string' ? parseHex(hex) : null;
}

// Design Tokens Community Group: { $value, $type }, in groups that may give the type; and
// { value, type }, as tools wrote them before, or only { value } in a group named color. A
// token that points at another one, such as "{color.blue}", is the same color with one
// more name.
const COLOR_GROUP = /^colou?rs?$/i;

function readTokens(json) {
  const tokens = new Map(); // path -> value
  const visit = (node, path, type) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    const isOld = typeof node.type === 'string' || (typeof node.value === 'string' && path.some((name) => COLOR_GROUP.test(name)));
    const value = node.$value ?? (isOld ? node.value : undefined);
    const own = node.$type ?? (value === undefined ? type : node.type ?? type);
    if (value !== undefined) {
      if (own === undefined || own === 'color') tokens.set(path.join('.'), value);
      return;
    }
    for (const [key, inner] of Object.entries(node)) if (!key.startsWith('$')) visit(inner, [...path, key], own);
  };
  visit(json, [], undefined);
  // Some tools leave out the first groups, as in "{blue}": the end of a path is enough when
  // only one token has it.
  const ends = new Map(); // end of a path -> path, or null when there are several
  for (const path of tokens.keys()) {
    for (let dot = path.indexOf('.'); dot >= 0; dot = path.indexOf('.', dot + 1)) {
      const end = path.slice(dot + 1);
      ends.set(end, ends.has(end) ? null : path);
    }
  }
  const find = (target) => (tokens.has(target) ? target : ends.get(target));
  const resolve = (value, seen = []) => {
    const target = typeof value === 'string' ? /^\{([^{}]+)\}$/.exec(value)?.[1].trim() : undefined;
    if (target === undefined) return tokenColor(value);
    const path = find(target) ?? find(target.replace(/\.value$/, '')); // "{color.blue.value}", in older files
    return !path || seen.includes(path) ? null : resolve(tokens.get(path), [...seen, path]);
  };
  return [...tokens].map(([name, value]) => ({ rgb: resolve(value), name }));
}

function readAny(bytes) {
  if (String.fromCharCode(...bytes.subarray(0, 4)) === 'ASEF') return readAse(bytes);
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); } // old files
  if (/^\s*GIMP Palette/.test(text)) return readGpl(text);
  if (/^\s*\{/.test(text)) return readTokens(JSON.parse(text));
  if (/<(\w+:)?color-table\b/.test(text)) return readSoc(text);
  throw new Error('not a palette file');
}

// --- Choice

// The names of the main colors, in the order in which they are chosen, and of the
// background and the text. In English and Spanish, as Coloryard exports them.
const MAIN = [/^(primary|main|brand|principal|primario|marca)$/, /^(secondary|secundario)$/, /^(accent|acento)$/];
const BACKGROUND = /^(background|bg|fondo)$/, TEXT = /^(text|foreground|fg|texto)$/;

const DARK_GROUP = /(^|\.)dark\./i;

// 'color.brand.500' and 'Brand color' are both 'brand'.
const plainName = (name) => name.toLowerCase().split(/[./]/).filter((part, i, parts) => i === 0 || i < parts.length - 1 || !/^(base|default|500)$/.test(part))
  .at(-1).replace(/^colou?r[\s_-]+|[\s_-]+colou?r$|[\s_-]+(base|default|500)$/g, '').trim();

const isPlain = ({ rgb }) => ['#ffffff', '#000000'].includes(formatHex(rgb));

// A palette does not say how much each color is used. A short one is taken whole. Of a
// longer one, the colors named as the main ones, or else a few vivid ones as different
// from each other as they can be; then its background and its text.
function choosePalette(found) {
  if (found.length <= MAX_COLORS) return { chosen: found, isGuess: false };
  // Of design tokens with a dark version too, the names of the light one come first.
  const named = (pattern) => [(name) => !DARK_GROUP.test(name), () => true].map((isWanted) => found.find(({ names }) => (
    names.some((name) => isWanted(name) && pattern.test(plainName(name)))))).find(Boolean);
  const chosen = [...new Set(MAIN.map(named).filter(Boolean))], isGuess = !chosen.length;
  const items = found.map((color) => ({ color, ...rgbToOklch(color.rgb) }));
  if (isGuess) {
    const vivid = items.filter(({ c }) => c >= VIVID), most = Math.max(...vivid.map(({ c }) => c));
    const strong = vivid.filter(({ l, c }) => c >= STRONG * most && l >= MIDDLE[0] && l <= MIDDLE[1]);
    const pool = (strong.length ? strong : vivid).map(({ color }) => color);
    const room = (color) => Math.min(...chosen.map((other) => distance(other, color)));
    if (pool.length) chosen.push(pool[0]);
    while (pool.length && chosen.length < MAX_VIVID) {
      const next = pool.reduce((best, color) => (room(color) > room(best) ? color : best));
      if (room(next) < MIN_DISTANCE) break;
      chosen.push(next);
    }
  }
  for (const [pattern, test] of [[BACKGROUND, ({ l }) => l >= LIGHT], [TEXT, ({ l }) => l <= DARK]]) {
    const grayest = items.filter((item) => test(item) && item.c < VIVID && !isPlain(item.color)).sort((a, b) => a.c - b.c)[0]?.color;
    const color = named(pattern) ?? grayest;
    if (color && !isPlain(color) && chosen.every((other) => distance(other, color) >= MIN_DISTANCE)) chosen.push(color);
  }
  return { chosen: chosen.length ? chosen : found.slice(0, 1), isGuess };
}

// Resolves to the same as readOffice, with every different color in the order of the file.
//   notice   a list with 'unranked' when nothing says which colors are the main ones,
//            'many' when there are more than MAX_FOUND, and 'approximate' for CMYK colors
export async function readPaletteFile(file) {
  if (file.size > MAX_SIZE) throw new SourceError('large');
  const colors = new Map(), notice = []; // hex -> { rgb, names }
  for (const { rgb, name, approximate } of readAny(new Uint8Array(await file.arrayBuffer()))) {
    if (!rgb || ![rgb.r, rgb.g, rgb.b].every(Number.isFinite)) continue;
    const color = visible(rgb), hex = formatHex(color);
    const label = CODE.test(name.trim()) ? '' : name.trim();
    if (!colors.has(hex)) {
      if (colors.size === MAX_FOUND) { notice.push('many'); break; }
      colors.set(hex, { rgb: color, names: [] });
    }
    if (approximate && !notice.includes('approximate')) notice.push('approximate');
    const { names } = colors.get(hex);
    if (label && !names.includes(label)) names.push(label);
  }
  const found = [...colors.values()], { chosen, isGuess } = choosePalette(found);
  return { found, chosen: chosen.map(({ rgb }) => rgb), notice: isGuess ? ['unranked', ...notice] : notice };
}
