// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the colors that an Office file really uses in backgrounds, shapes, tables,
// charts and text, given directly or through its theme, the most used first. A theme
// color made lighter or darker counts as it is seen. Pictures are not read.
import { drawingShade, excelShade, shadeName, wordShade } from './shades.js';
import { SLOTS, allRelated, attributes, openOffice, related, schemeOf } from './theme.js';

const FILL = 3, TEXT = 2, LINE = 1; // what a use is worth, as in style sheets
const MAX_TOTAL = 40e6; // characters read of a file; the rest is left out
const MIN_ALPHA = 50000; // more translucent colors are shadows and overlays

// --- XML as a tree of { name, attrs, children, text }, with names without prefix

function parse(xml) {
  const root = { name: '', attrs: {}, children: [], text: '' }, stack = [root];
  for (const [, close, name, rest, text] of (xml ?? '').matchAll(/<(\/?)([A-Za-z_][\w:.-]*)([^>]*)>|([^<]+)/g)) {
    const top = stack.at(-1);
    if (text !== undefined) { top.text += text; continue; }
    const local = name.slice(name.indexOf(':') + 1);
    if (close) {
      const at = stack.findLastIndex((node) => node.name === local);
      if (at > 0) stack.length = at;
      continue;
    }
    const attrs = Object.fromEntries(Object.entries(attributes(rest)).map(([key, value]) => [key.slice(key.indexOf(':') + 1), value]));
    const node = { name: local, attrs, children: [], text: '' };
    // The fallback repeats, for old programs, what the choice before it draws.
    if (local !== 'Fallback') top.children.push(node);
    if (!rest.endsWith('/')) stack.push(node);
  }
  return root;
}
const child = (node, ...path) => path.reduce((at, name) => at?.children.find((other) => other.name === name), node);
function* all(node, names, skip = []) {
  for (const other of node?.children ?? []) {
    if (skip.includes(other.name)) continue;
    if (names.includes(other.name)) yield other;
    yield* all(other, names, skip);
  }
}
const hexOf = (value) => (/^[0-9a-f]{6}$/i.test(value ?? '') ? '#' + value.toLowerCase() : null);
const isOn = (value) => value === '1' || value === 'true' || value === 'on';

// --- The count. A color is { hex, from }, where from is a slot of the theme, such as
// 'accent2' or 'accent2 lighter', or 'direct'.

class Count {
  colors = new Map();
  add(color, weight, kind, uses = 1) {
    if (!color?.hex) return;
    if (!this.colors.has(color.hex)) this.colors.set(color.hex, { hex: color.hex, weight: 0, uses: 0, kinds: [], from: [] });
    const entry = this.colors.get(color.hex);
    entry.weight += weight;
    entry.uses += uses;
    if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
    if (!entry.from.includes(color.from)) entry.from.push(color.from);
  }
  // Several colors for one use, as in a gradient, share its weight.
  addAll(colors, weight, kind) { for (const color of colors) this.add(color, weight / colors.length, kind); }
}
const shaded = (color, change) => { const hex = change(color.hex); return { hex, from: shadeName(color.from, color.hex, hex) }; };
const direct = (hex) => (hex ? { hex, from: 'direct' } : null);

// --- DrawingML: the shapes, tables and charts of the three programs

const DEFAULT_MAP = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
const PRESET = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00' };
const COLORS = ['srgbClr', 'schemeClr', 'sysClr', 'prstClr'];
const FILLS = ['solidFill', 'gradFill', 'pattFill', 'noFill', 'blipFill', 'grpFill'];

class Drawing {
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
      const level = `lvl${Number(child(paragraph, 'pPr')?.attrs.lvl ?? 0) + 1}pPr`, seen = new Map();
      for (const run of paragraph.children) {
        if (!['r', 'fld'].includes(run.name) || !child(run, 't')?.text.trim()) continue;
        const props = child(run, 'rPr');
        const color = child(props, 'hlinkClick') ? this.slot('hlink') : (this.fill(props) ?? [inherited(level)])[0];
        if (color) seen.set(color.hex, color);
        const mark = this.color(child(props, 'highlight'));
        if (mark) this.count.add(mark, FILL, 'highlight');
      }
      // Once for each paragraph: programs split a line in runs as they like.
      for (const color of seen.values()) this.count.add(color, TEXT, 'text');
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
async function linked(read, part, drawing) {
  for (const path of await allRelated(read.zip, part, 'chart')) drawing.chart(await read(path));
  for (const path of await allRelated(read.zip, part, 'diagramDrawing')) drawing.walk(await read(path));
}

// --- PowerPoint

const TITLES = ['title', 'ctrTitle'], OTHERS = ['dt', 'ftr', 'sldNum'];
const typeOf = (type = 'body') => (TITLES.includes(type) ? 'title' : OTHERS.includes(type) ? type : 'body');
const holder = (shape) => child(shape, 'nvSpPr', 'nvPr', 'ph')?.attrs;

async function presentation(read, main, count) {
  const styles = await related(read.zip, main, 'tableStyles'), tableStyles = styles && await read(styles);
  for (const path of await allRelated(read.zip, main, 'slide')) {
    const layoutPath = await related(read.zip, path, 'slideLayout');
    const masterPath = layoutPath && await related(read.zip, layoutPath, 'slideMaster');
    const [slide, layout, master] = [child(await read(path), 'sld'), child(await read(layoutPath), 'sldLayout'), child(await read(masterPath), 'sldMaster')];
    const theme = await read.theme(masterPath ?? main) ?? await read.theme(main) ?? {};
    const drawing = new Drawing(count, theme, { ...child(master, 'clrMap')?.attrs, ...child(slide, 'clrMapOvr', 'overrideClrMapping')?.attrs });

    const background = [slide, layout, master].map((part) => child(part, 'cSld', 'bg')).find(Boolean);
    const reference = drawing.color(child(background, 'bgRef'));
    count.addAll(drawing.fill(child(background, 'bgPr')) ?? [reference].filter(Boolean), FILL, 'background');

    // What the layout and the master draw is seen in the slide, but not their placeholders.
    const decoration = (shape) => (holder(shape) ? false : null);
    if (slide?.attrs.showMasterSp !== '0') {
      drawing.walk(layout, tableStyles, decoration);
      if (layout?.attrs.showMasterSp !== '0') drawing.walk(master, tableStyles, decoration);
    }
    const holders = (part) => [...all(part, ['sp'])].filter(holder);
    const inLayout = holders(layout), inMaster = holders(master);
    drawing.walk(slide, tableStyles, (shape) => {
      const own = holder(shape);
      if (!own) return null;
      const model = inLayout.find((other) => own.idx !== undefined && holder(other).idx === own.idx) ?? inLayout.find((other) => typeOf(holder(other).type) === typeOf(own.type));
      const type = typeOf(own.type ?? holder(model)?.type);
      const like = [model, inMaster.find((other) => typeOf(holder(other).type) === type)].filter(Boolean);
      const lists = like.map((other) => child(other, 'txBody', 'lstStyle'));
      lists.push(child(master, 'txStyles', { title: 'titleStyle', body: 'bodyStyle' }[type] ?? 'otherStyle'));
      return { like, text: (level) => lists.reduce((found, list) => found ?? drawing.listStyle(list, level), undefined) };
    });
    await linked(read, path, drawing);
  }
}

// --- Word

const WORD_SLOTS = { text1: 'dk1', dark1: 'dk1', background1: 'lt1', light1: 'lt1', text2: 'dk2', dark2: 'dk2', background2: 'lt2', light2: 'lt2', hyperlink: 'hlink', followedHyperlink: 'folHlink' };
const MARKERS = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#00ff00', blue: '#0000ff', yellow: '#ffff00', cyan: '#00ffff', magenta: '#ff00ff', darkBlue: '#000080', darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0' };

async function document(read, main, count) {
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
    const props = child(node, 'pPr'), id = child(props, 'pStyle')?.attrs.val ?? normal, seen = new Map();
    const runs = [...all(node, ['r'], ['p'])].filter((run) => child(run, 't')?.text.trim());
    if (runs.length) shading(child(props, 'shd') ? props : styled(id, ['pPr', 'shd']) && { children: [styled(id, ['pPr', 'shd'])] });
    for (const run of runs) {
      const own = child(run, 'rPr');
      const color = colorOf(child(own, 'color') ?? styled(child(own, 'rStyle')?.attrs.val, ['rPr', 'color']) ?? styled(id, ['rPr', 'color'])) ?? inTable.get(node) ?? defaults;
      if (color) seen.set(color.hex, color);
      shading(own);
      count.add(direct(MARKERS[child(own, 'highlight')?.attrs.val]), FILL, 'highlight');
    }
    for (const color of seen.values()) count.add(color, TEXT, 'text');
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

// --- Excel

// The colors that old versions of Excel had by number; 0 to 7 repeat 8 to 15.
const INDEXED = `000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 800000 008000 000080 808000 800080 008080 c0c0c0 808080
9999ff 993366 ffffcc ccffff 660066 ff8080 0066cc ccccff 000080 ff00ff ffff00 00ffff 800080 800000 008080 0000ff
00ccff ccffff ccffcc ffff99 99ccff ff99cc cc99ff ffcc99 3366ff 33cccc 99cc00 ffcc00 ff9900 ff6600 666699 969696
003366 339966 003300 333300 993300 993366 333399 333333`.split(/\s+/);
const EXCEL_SLOTS = ['lt1', 'dk1', 'lt2', 'dk2', ...SLOTS.slice(4)];

async function workbook(read, main, count) {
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

// Resolves to { used, cut }: used is a list of { hex, weight, uses, kinds, from }, and
// cut tells that the file was too large to read it all.
export async function readUsed(file) {
  const { zip, main } = await openOffice(file), count = new Count(), trees = new Map(), themes = new Map();
  let total = 0, cut = false;
  const read = async (path) => {
    if (!path) return null;
    // Layouts and masters are read once, however many slides use them.
    if (!trees.has(path)) trees.set(path, parse(await read.text(path)));
    return trees.get(path);
  };
  read.zip = zip;
  read.text = async (path) => {
    if (total > MAX_TOTAL) { cut = true; return ''; }
    const text = await zip.text(path, true) ?? '';
    if (text.length >= 8e6) cut = true;
    total += text.length;
    return text;
  };
  read.theme = async (part) => {
    if (!themes.has(part)) {
      const path = await related(zip, part, 'theme');
      themes.set(part, path && schemeOf(await zip.text(path))?.colors);
    }
    return themes.get(part);
  };
  // By what it holds and not by its extension.
  const has = (kind) => allRelated(zip, main, kind).then(({ length }) => length > 0);
  if (main && (await has('slideMaster') || await has('slide'))) await presentation(read, main, count);
  else if (main && await has('worksheet')) await workbook(read, main, count);
  else if (main && /document|<w:/.test(main)) await document(read, main, count);
  return { used: [...count.colors.values()].sort((a, b) => b.weight - a.weight), cut };
}
