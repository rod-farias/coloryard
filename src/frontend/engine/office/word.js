// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors used in a Word document, with what its styles give.
import { FILL, MARK, TEXT, direct, shaded } from './count.js';
import { Drawing, linked } from './drawing.js';
import { allRelated, related } from './parts.js';
import { wordShade } from './shades.js';
import { all, child, hexOf, isOn } from './xml.js';

const WORD_SLOTS = { text1: 'dk1', dark1: 'dk1', background1: 'lt1', light1: 'lt1', text2: 'dk2', dark2: 'dk2', background2: 'lt2', light2: 'lt2', hyperlink: 'hlink', followedHyperlink: 'folHlink' };
const MARKERS = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#00ff00', blue: '#0000ff', yellow: '#ffff00', cyan: '#00ffff', magenta: '#ff00ff', darkBlue: '#000080', darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0' };

export async function wordDocument(read, main, count) {
  const theme = await read.theme(main) ?? {}, drawing = new Drawing(count, theme);
  const slot = (name) => { const at = WORD_SLOTS[name] ?? name; return theme[at] ? { hex: theme[at], from: at } : null; };
  const themed = (name, tint, shade, written) => { const base = slot(name); return base && shaded(base, (hex) => wordShade(hex, { tint, shade }, hexOf(written))); };
  const colorOf = (node) => node && (themed(node.attrs.themeColor, node.attrs.themeTint, node.attrs.themeShade, node.attrs.val) ?? (node.attrs.val === 'auto' ? direct('#000000') : direct(hexOf(node.attrs.val))));
  const shading = (props) => {
    const node = child(props, 'shd');
    if (node) count.add(themed(node.attrs.themeFill, node.attrs.themeFillTint, node.attrs.themeFillShade, node.attrs.fill) ?? direct(hexOf(node.attrs.fill)), FILL, 'fill');
  };
  const stylesPath = await related(read.zip, main, 'styles'), sheet = child(stylesPath && await read(stylesPath), 'styles');
  const styles = new Map((sheet?.children ?? []).filter(({ name }) => name === 'style').map((style) => [style.attrs.styleId, style]));
  const normal = [...styles.values()].find(({ attrs }) => attrs.type === 'paragraph' && isOn(attrs.default))?.attrs.styleId;
  const chain = (id) => {
    const list = [];
    for (let style = styles.get(id); style && !list.includes(style); style = styles.get(child(style, 'basedOn')?.attrs.val)) list.push(style);
    return list;
  };
  // In a table style, a path can begin with the type of one of its parts, such as firstRow.
  const step = (style, [name, ...rest]) => { const part = style.children.find((other) => other.name === 'tblStylePr' && other.attrs.type === name); return part ? child(part, ...rest) : child(style, name, ...rest); };
  const styled = (id, path) => chain(id).map((style) => step(style, path)).find(Boolean);
  const inTable = new Map(); // the color that a table style gives to a paragraph
  const defaults = colorOf(child(sheet, 'docDefaults', 'rPrDefault', 'rPr', 'color')) ?? slot('text1') ?? direct('#000000');

  const table = (node) => {
    const props = child(node, 'tblPr'), look = child(props, 'tblLook')?.attrs ?? {}, bits = parseInt(look.val ?? '0', 16);
    const shown = { firstRow: look.firstRow ? isOn(look.firstRow) : bits & 0x20, band1Horz: look.noHBand ? !isOn(look.noHBand) : !(bits & 0x400) };
    for (const style of chain(child(props, 'tblStyle')?.attrs.val)) {
      shading(child(style, 'tcPr'));
      for (const part of style.children) {
        if (part.name !== 'tblStylePr' || !shown[part.attrs.type]) continue;
        shading(child(part, 'tcPr'));
      }
    }
    // The text of each cell takes the color of the style, unless it has one of its own.
    // The last part that has a color wins.
    const text = (type) => colorOf(styled(child(props, 'tblStyle')?.attrs.val, type ? [type, 'rPr', 'color'] : ['rPr', 'color']));
    const on = (name, bit) => (look[name] ? isOn(look[name]) : Boolean(bits & bit));
    const [first, last, left, right] = [on('firstRow', 0x20), on('lastRow', 0x40), on('firstColumn', 0x80), on('lastColumn', 0x100)];
    const rows = [...all(node, ['tr'], ['tbl'])];
    for (const [y, row] of rows.entries()) {
      const cells = [...all(row, ['tc'], ['tbl'])];
      for (const [x, cell] of cells.entries()) {
        const parts = [null];
        if (shown.band1Horz) parts.push((y - (first ? 1 : 0)) % 2 ? 'band2Horz' : 'band1Horz');
        if (last && y === rows.length - 1) parts.push('lastRow');
        if (first && y === 0) parts.push('firstRow');
        if (right && x === cells.length - 1) parts.push('lastCol');
        if (left && x === 0) parts.push('firstCol');
        const color = parts.reduce((found, type) => text(type) ?? found, null);
        if (color) for (const paragraph of all(cell, ['p'], ['tbl', 'txbxContent'])) inTable.set(paragraph, color);
      }
    }
  };
  const paragraph = (node) => {
    const props = child(node, 'pPr'), id = child(props, 'pStyle')?.attrs.val ?? normal, seen = new Map(), marks = new Set();
    const runs = [...all(node, ['r'], ['p'])].filter((run) => child(run, 't')?.text.trim());
    if (runs.length) shading(child(props, 'shd') ? props : styled(id, ['pPr', 'shd']) && { children: [styled(id, ['pPr', 'shd'])] });
    for (const run of runs) {
      const own = child(run, 'rPr');
      const color = colorOf(child(own, 'color') ?? styled(child(own, 'rStyle')?.attrs.val, ['rPr', 'color']) ?? styled(id, ['rPr', 'color'])) ?? inTable.get(node) ?? defaults;
      if (color) seen.set(color.hex, color);
      shading(own);
      marks.add(MARKERS[child(own, 'highlight')?.attrs.val]);
    }
    for (const color of seen.values()) count.add(color, TEXT, 'text');
    for (const hex of marks) count.add(direct(hex), MARK, 'highlight');
  };
  for (const path of [main, ...await allRelated(read.zip, main, 'header'), ...await allRelated(read.zip, main, 'footer')]) {
    const root = await read(path);
    for (const node of all(root, ['background', 'tbl', 'tcPr', 'p', 'wsp'])) {
      if (node.name === 'background') count.add(themed(node.attrs.themeColor, node.attrs.themeTint, node.attrs.themeShade, node.attrs.color) ?? direct(hexOf(node.attrs.color)), FILL, 'background');
      else if (node.name === 'tbl') table(node);
      else if (node.name === 'tcPr') shading(node);
      else if (node.name === 'p') paragraph(node);
      else drawing.shape(node);
    }
    await linked(read, path, drawing);
  }
}
