// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors used in the cells, tables and drawings of an Excel workbook.
import { THEME_SLOTS } from '../pptx.js';
import { FILL, LINE, TEXT, direct, shaded } from './count.js';
import { Drawing, linked } from './drawing.js';
import { allRelated, related } from './parts.js';
import { excelShade } from './shades.js';
import { all, attributes, child, hexOf } from './xml.js';

// The colors that old versions of Excel had by number; 0 to 7 repeat 8 to 15.
const INDEXED = `000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 800000 008000 000080 808000 800080 008080 c0c0c0 808080
9999ff 993366 ffffcc ccffff 660066 ff8080 0066cc ccccff 000080 ff00ff ffff00 00ffff 800080 800000 008080 0000ff
00ccff ccffff ccffcc ffff99 99ccff ff99cc cc99ff ffcc99 3366ff 33cccc 99cc00 ffcc00 ff9900 ff6600 666699 969696
003366 339966 003300 333300 993300 993366 333399 333333`.split(/\s+/);
const EXCEL_SLOTS = ['lt1', 'dk1', 'lt2', 'dk2', ...THEME_SLOTS.slice(4)];

export async function workbook(read, main, count) {
  const theme = await read.theme(main) ?? {}, drawing = new Drawing(count, theme);
  const slot = (at) => (theme[at] ? { hex: theme[at], from: at } : null);
  const stylesPath = await related(read.zip, main, 'styles'), sheet = child(stylesPath && await read(stylesPath), 'styleSheet');
  const custom = child(sheet, 'colors', 'indexedColors')?.children.map(({ attrs }) => attrs.rgb.slice(-6));
  const colorOf = (node) => {
    const { rgb, theme: number, indexed, tint } = node?.attrs ?? {}, base = slot(EXCEL_SLOTS[number]);
    if (number !== undefined) return base && shaded(base, (hex) => excelShade(hex, Number(tint ?? 0)));
    if (indexed !== undefined) return direct(hexOf(indexed < 64 ? custom?.[indexed] ?? INDEXED[indexed < 8 ? indexed : indexed - 8] : null));
    return direct(hexOf(rgb?.slice(-6)));
  };
  const items = (list) => child(sheet, list)?.children ?? [];
  const fonts = items('fonts').map((font) => colorOf(child(font, 'color')) ?? slot('dk1'));
  const fills = items('fills').map((fill) => {
    const pattern = child(fill, 'patternFill');
    if (pattern) {
      const kind = pattern.attrs.patternType ?? 'none', names = kind === 'none' ? [] : kind === 'solid' ? ['fgColor'] : ['fgColor', 'bgColor'];
      return names.map((name) => colorOf(child(pattern, name))).filter(Boolean);
    }
    return [...all(fill, ['stop'])].map((stop) => colorOf(child(stop, 'color'))).filter(Boolean);
  });
  // The colors of the sides of a cell, each once. Automatic ones, black, are left out.
  const borders = items('borders').map((border) => [...new Map(border.children
    .filter(({ attrs }) => (attrs.style ?? 'none') !== 'none').map((side) => colorOf(child(side, 'color'))).filter(Boolean).map((color) => [color.hex, color])).values()]);
  const formats = items('cellXfs').map(({ attrs }) => ({ text: fonts[attrs.fontId], fill: fills[attrs.fillId] ?? [], border: borders[attrs.borderId] ?? [] }));

  // The color of the headings in the styles of Excel, which are not in the file: measured
  // in Excel in its 60 styles. Null is the usual color.
  const headingOf = (name) => {
    const [, tone, digits] = /^TableStyle(Light|Medium|Dark)(\d+)$/.exec(name ?? '') ?? [], number = Number(digits);
    if (tone === 'Dark' || (tone === 'Medium' && number <= 21) || (tone === 'Light' && number >= 8 && number <= 14)) return slot('lt1');
    const accent = tone === 'Light' && number >= 2 && number <= 7 ? slot('accent' + (number - 1)) : null;
    return accent && shaded(accent, (hex) => excelShade(hex, -0.249977111117893));
  };
  const letters = (column) => (column > 0 ? letters(Math.floor((column - 1) / 26)) + String.fromCharCode(65 + (column - 1) % 26) : '');
  const columnOf = (text) => [...text].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);
  // Gives to `headings`, by cell, the color of the headings of a table.
  const addHeadings = (headings, table) => {
    const [, left, top, right] = /^([A-Z]+)(\d+):([A-Z]+)\d+$/.exec(table?.attrs.ref ?? '') ?? [], color = headingOf(child(table, 'tableStyleInfo')?.attrs.name);
    if (!left || !color || table.attrs.headerRowCount === '0') return;
    for (let column = columnOf(left); column <= columnOf(right); column++) headings.set(letters(column) + top, color);
  };

  // Of a table of ten thousand rows, one color does not count ten thousand times more
  // than that of its heading: the root of the number of cells.
  const cells = (color, number, weight, kind) => count.add(color, weight * Math.sqrt(number), kind, number);
  for (const path of await allRelated(read.zip, main, 'worksheet')) {
    const xml = await read.text(path), painted = new Map(), written = new Map(), lined = new Map(), headings = new Map(), tables = [];
    for (const part of await allRelated(read.zip, path, 'table')) tables.push(child(await read(part), 'table'));
    for (const table of tables) addHeadings(headings, table);
    const more = (map, color, number = 1) => { if (color) map.set(color.hex, { color, number: (map.get(color.hex)?.number ?? 0) + number }); };
    for (const [, rest, next] of xml.matchAll(/<(?:\w+:)?c(\s[^>]*)?>(?=(<(?:\w+:)?(?:v|is|f)\b)?)/g)) {
      const format = formats[/\ss="(\d+)"/.exec(rest ?? '')?.[1] ?? 0];
      for (const color of format?.fill ?? []) more(painted, color);
      for (const color of format?.border ?? []) more(lined, color);
      if (!next || rest?.endsWith('/')) continue;
      // A color given to the cell goes before that of the table.
      const heading = headings.size && (!format?.text || format.text.hex === fonts[0]?.hex) ? headings.get(/\sr="([A-Z]+\d+)"/.exec(rest ?? '')?.[1]) : null;
      more(written, heading || format?.text);
    }
    for (const { color, number } of painted.values()) cells(color, number, FILL, 'fill');
    for (const { color, number } of written.values()) cells(color, number, TEXT, 'text');
    for (const { color, number } of lined.values()) cells(color, number, LINE, 'line');
    count.add(colorOf({ attrs: attributes(xml.match(/<(?:\w+:)?tabColor\s([^>]*)>/)?.[1] ?? '') }), LINE, 'tab');

    for (const table of tables) {
      const info = child(table, 'tableStyleInfo');
      // The styles of Excel are not in the file. They come in rows of seven: one without
      // color and one for each accent; the last dark ones take the accents two by two.
      const [, tone, number] = /^TableStyle(Light|Medium|Dark)(\d+)$/.exec(info?.attrs.name ?? '') ?? [];
      const accent = tone === 'Dark' && number > 7 ? (number - 8) * 2 - 1 : (number - 1) % 7;
      const columns = Number(child(table, 'tableColumns')?.attrs.count ?? 1);
      if (tone && accent > 0) cells(slot('accent' + accent), columns, tone === 'Light' ? LINE : FILL, 'table');
    }
    for (const part of await allRelated(read.zip, path, 'drawing')) {
      drawing.walk(await read(part));
      await linked(read, part, drawing);
    }
  }
}
