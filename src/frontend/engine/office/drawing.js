// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shapes, tables, charts and SmartArt that the three programs write alike (DrawingML).
import { FILL, LINE, MARK, TEXT, direct, shaded } from './count.js';
import { allRelated } from './parts.js';
import { drawingShade } from './shades.js';
import { all, child, hexOf, isOn } from './xml.js';

const MIN_ALPHA = 50000; // more translucent colors are shadows and overlays
const DEFAULT_MAP = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
const PRESET = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00' };
const COLORS = ['srgbClr', 'schemeClr', 'sysClr', 'prstClr'];
const FILLS = ['solidFill', 'gradFill', 'pattFill', 'noFill', 'blipFill', 'grpFill'];

export class Drawing {
  constructor(count, theme, map = {}) { Object.assign(this, { count, theme, map: { ...DEFAULT_MAP, ...map } }); }
  slot(name) {
    const slot = this.map[name] ?? name;
    return this.theme[slot] ? { hex: this.theme[slot], from: slot } : null;
  }
  // The color inside a node such as solidFill or fontRef.
  color(node) {
    const found = node?.children.find(({ name }) => COLORS.includes(name));
    if (!found || Number(child(found, 'alpha')?.attrs.val ?? 100000) < MIN_ALPHA) return null;
    const { val, lastClr } = found.attrs;
    const base = found.name === 'schemeClr' ? this.slot(val) : direct(found.name === 'prstClr' ? PRESET[val] : hexOf(found.name === 'sysClr' ? lastClr : val));
    const changes = found.children.map(({ name, attrs }) => [name, Number(attrs.val)]);
    return base && shaded(base, (hex) => drawingShade(hex, changes));
  }
  // The colors that a node such as spPr fills with, or null when it does not say.
  fill(props) {
    const fill = props?.children.find(({ name }) => FILLS.includes(name));
    if (!fill) return null;
    if (fill.name === 'solidFill') return [this.color(fill)].filter(Boolean);
    if (fill.name === 'gradFill') return [...all(fill, ['gs'])].map((stop) => this.color(stop)).filter(Boolean);
    if (fill.name === 'pattFill') return [this.color(child(fill, 'fgClr')), this.color(child(fill, 'bgClr'))].filter(Boolean);
    return [];
  }
  reference(style, name) {
    const node = child(style, name);
    return node && node.attrs.idx !== '0' ? [this.color(node)].filter(Boolean) : [];
  }
  // `like`: the same placeholder in the layout and the master, which give what it lacks.
  shape(node, like = []) {
    const props = [node, ...like].map((other) => child(other, 'spPr')), style = child(node, 'style');
    const first = (list, otherwise) => list.reduce((found, item) => found ?? this.fill(item), null) ?? otherwise;
    const fill = first(props, this.reference(style, 'fillRef')), lines = props.map((item) => child(item, 'ln'));
    this.count.addAll(fill, FILL, 'fill');
    // An outline of no width around a filled shape is a hair that nobody notices.
    if (fill.length && lines.find((line) => line?.attrs.w !== undefined)?.attrs.w === '0') return;
    this.count.addAll(first(lines, this.reference(style, 'lnRef')), LINE, 'line');
  }
  // `inherited(level)` gives the color of the text that has none of its own.
  text(body, inherited) {
    for (const paragraph of all(body, ['p'])) {
      const level = `lvl${Number(child(paragraph, 'pPr')?.attrs.lvl ?? 0) + 1}pPr`, seen = new Map(), marks = new Map();
      for (const run of paragraph.children) {
        if (!['r', 'fld'].includes(run.name) || !child(run, 't')?.text.trim()) continue;
        const props = child(run, 'rPr');
        const color = child(props, 'hlinkClick') ? this.slot('hlink') : (this.fill(props) ?? [inherited(level)])[0];
        if (color) seen.set(color.hex, color);
        const mark = this.color(child(props, 'highlight'));
        if (mark) marks.set(mark.hex, mark);
      }
      // Once for each paragraph: programs split a line in runs as they like.
      for (const color of seen.values()) this.count.add(color, TEXT, 'text');
      for (const mark of marks.values()) this.count.add(mark, MARK, 'highlight');
    }
  }
  listStyle(list, level) { return this.fill(child(list, level, 'defRPr'))?.[0]; }
  // Everything drawn under a node. `placeholder(shape)` gives { like, text } for the
  // placeholders of a slide, and null for the other shapes.
  walk(node, tableStyles, placeholder = () => null) {
    for (const shape of all(node, ['sp', 'cxnSp', 'wsp'])) {
      const known = placeholder(shape), body = child(shape, 'txBody');
      if (known === false) continue;
      this.shape(shape, known?.like);
      const reference = this.color(child(shape, 'style', 'fontRef'));
      if (body) this.text(body, (level) => this.listStyle(child(body, 'lstStyle'), level) ?? known?.text(level) ?? reference ?? this.slot('tx1'));
    }
    for (const table of all(node, ['tbl'])) this.table(table, tableStyles);
  }
  table(table, tableStyles) {
    const props = child(table, 'tblPr'), id = child(props, 'tableStyleId')?.text.trim();
    const style = id && [...all(tableStyles, ['tblStyle'])].find(({ attrs }) => attrs.styleId === id);
    for (const [part, shown] of [['wholeTbl', true], ['firstRow', isOn(props?.attrs.firstRow)], ['band1H', isOn(props?.attrs.bandRow)]]) {
      const rules = shown && child(style, part);
      if (!rules) continue;
      this.count.addAll(this.fill(child(rules, 'tcStyle', 'fill')) ?? [], FILL, 'table');
      this.count.add(this.color(child(rules, 'tcTxStyle')), TEXT, 'text');
    }
    for (const cell of all(table, ['tc'])) {
      this.count.addAll(this.fill(child(cell, 'tcPr')) ?? [], FILL, 'fill');
      this.text(child(cell, 'txBody'), () => null);
    }
  }
  // The colors of the series. Without one of its own, a series takes the next accent.
  chart(root) {
    for (const [i, series] of [...all(root, ['ser'])].entries()) {
      const colors = new Map();
      for (const props of all(series, ['spPr'], ['dLbls', 'errBars', 'trendline'])) {
        const own = this.fill(props), [color] = own?.length ? own : this.fill(child(props, 'ln')) ?? [];
        if (color) colors.set(color.hex, color);
      }
      if (!colors.size) colors.set('', this.slot(`accent${(i % 6) + 1}`));
      for (const color of colors.values()) this.count.add(color, FILL, 'chart');
    }
  }
}

// The charts and SmartArt drawings that a part points at.
export async function linked(read, part, drawing) {
  for (const path of await allRelated(read.zip, part, 'chart')) drawing.chart(await read(path));
  for (const path of await allRelated(read.zip, part, 'diagramDrawing')) drawing.walk(await read(path));
}
