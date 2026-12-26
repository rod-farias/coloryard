// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports a color system as a PowerPoint file (.pptx) whose theme holds the
// palette. PowerPoint, LibreOffice and Google Slides read the theme; PowerPoint can
// also apply it to another presentation (Design › Themes › Browse for Themes).
// See experiments/pptx-theme/ in v0.21.0. A gradient is exported too, as a fill that PowerPoint can
// edit.
import { formatHex, parseHex } from './color.js';
import { CONTRAST, contrastRatio } from './contrast.js';
import { gradientSteps } from './gradient.js';
import { zip } from './zip.js';

// The 12 slots of an Office color scheme, in the order the schema requires.
export const THEME_SLOTS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
// Slides name four of them by their use, and the master says which slot each one is: in a
// dark version, as in the dark themes of Office, the background is Dark 1.
const USES = {
  light: { dk1: 'tx1', lt1: 'bg1', dk2: 'tx2', lt2: 'bg2' },
  dark: { dk1: 'bg1', lt1: 'tx1', dk2: 'bg2', lt2: 'tx2' },
};
const FAMILIES = ['primary', 'accent', 'success', 'warning', 'error'];

// slot -> rgb. The accents are the chart colors, so charts look as in Coloryard. Only
// roles and charts are used, because a saved palette keeps nothing else: titles have the
// text on soft main, step 800 of its scale unless that does not read there.
export function themeColors({ roles, charts }, isDark = false) {
  const uses = { tx1: roles.text, bg1: roles.background, tx2: roles.onPrimarySoft, bg2: roles.surface };
  return {
    ...Object.fromEntries(Object.entries(USES[isDark ? 'dark' : 'light']).map(([slot, use]) => [slot, uses[use]])),
    ...Object.fromEntries(charts.map((rgb, i) => [`accent${i + 1}`, rgb])),
    hlink: roles.link, folHlink: roles.onAccentSoft,
  };
}

// The slot for the text of a new shape, which PowerPoint fills with the first accent and
// writes in Light 1. That stays if it reads, and if not it is the one that reads better.
export function shapeText({ lt1, dk1, accent1 }) {
  const light = contrastRatio(lt1, accent1);
  return light >= CONTRAST.text || light >= contrastRatio(dk1, accent1) ? 'lt1' : 'dk1';
}

// Filled shapes with a readable text: PowerPoint puts the same text on every accent,
// which does not read on all of them. [{ family, fill, label }], strong then soft.
export function readyShapes({ roles }) {
  const suffix = (name) => name[0].toUpperCase() + name.slice(1);
  return ['strong', 'soft'].map((kind) => FAMILIES.map((family) => kind === 'strong'
    ? { family, fill: roles[family + 'Fill'], label: roles[`on${suffix(family)}Fill`] }
    : { family, fill: roles[family + 'Soft'], label: roles[`on${suffix(family)}Soft`] }));
}

// --- XML

const OUTLINE = { r: 0.63, g: 0.63, b: 0.63 }; // seen on light and dark slides
const EMU = 12700; // per point
const INCH = 914400;
const WIDTH = 12192000, HEIGHT = 6858000; // 16:9
const MARGIN = 0.625 * INCH;
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const scheme = (name) => `<a:schemeClr val="${name}"/>`; // tx1, bg1, tx2, bg2, accent1…
const srgb = (rgb) => `<a:srgbClr val="${formatHex(rgb).slice(1).toUpperCase()}"/>`;
const solidFill = (color) => `<a:solidFill>${color}</a:solidFill>`;

// Office mixes the colors of a gradient in RGB, so the way between the two is written in
// this many colors, the most that PowerPoint lets edit.
export const GRADIENT_STOPS = 10;
const GRADIENT_WAYS = {
  right: '<a:lin ang="0" scaled="0"/>',
  down: '<a:lin ang="5400000" scaled="0"/>',
  diagonal: '<a:lin ang="2700000" scaled="0"/>',
  center: '<a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path>',
};
function gradientFill({ from, to, mix, direction }) {
  const stops = gradientSteps(from, to, GRADIENT_STOPS, mix);
  return `<a:gradFill rotWithShape="1"><a:gsLst>${stops.map((rgb, i) => `<a:gs pos="${Math.round(100000 * i / (stops.length - 1))}">${srgb(rgb)}</a:gs>`).join('')}</a:gsLst>${GRADIENT_WAYS[direction]}</a:gradFill>`;
}
const xfrm = ({ x, y, w, h }) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm>`;

function relationships(list) {
  return XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
    list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : `${REL}/${type}`}" Target="${escape(target)}"/>`).join('')
  }</Relationships>`;
}

// A new shape as PowerPoint makes it, but for the color of its text.
const newShape = (colors) => '<a:spDef><a:spPr/><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle><a:defPPr algn="ctr"><a:defRPr/></a:defPPr></a:lstStyle><a:style>'
  + '<a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="15000"/></a:schemeClr></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>'
  + `<a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="${shapeText(colors)}"/></a:fontRef></a:style></a:spDef>`;

function theme(name, colors) {
  const solid = solidFill('<a:schemeClr val="phClr"/>');
  return XML + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escape(name)}"><a:themeElements>`
    + `<a:clrScheme name="${escape(name)}">${THEME_SLOTS.map((slot) => `<a:${slot}>${srgb(colors[slot])}</a:${slot}>`).join('')}</a:clrScheme>`
    + '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>'
    + '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
    + `<a:fmtScheme name="Office"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst>`
    + `<a:lnStyleLst>${[6350, 12700, 19050].map((w) => `<a:ln w="${w}">${solid}</a:ln>`).join('')}</a:lnStyleLst>`
    + `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>`
    + `<a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>`
    + '</a:themeElements><a:objectDefaults>' + newShape(colors) + '</a:objectDefaults><a:extraClrSchemeLst/></a:theme>';
}

// A paragraph of runs: [[text, { size, color, bold }]]. Runs with a size are free
// text, in the body font; placeholders take their size and font from the master.
function paragraph(language, runs, { align } = {}) {
  return `<a:p>${align ? `<a:pPr algn="${align}"/>` : ''}${runs.map(([text, { size, color, bold } = {}]) => {
    const props = [size && `sz="${size * 100}"`, bold && 'b="1"'].filter(Boolean).join(' ');
    return `<a:r><a:rPr lang="${language}" ${props} dirty="0">${color ? solidFill(color) : ''}${size ? '<a:latin typeface="+mn-lt"/>' : ''}</a:rPr><a:t>${escape(text)}</a:t></a:r>`;
  }).join('')}</a:p>`;
}

// A shape or, with `placeholder`, a placeholder. `fill` is a color, and `gradient` a whole fill.
function shape(id, { box, placeholder, geometry = 'rect', fill, gradient, line, paragraphs = [], anchor, noBullets }) {
  const nv = placeholder ? `<p:nvPr><p:ph ${placeholder}/></p:nvPr>` : '<p:nvPr/>';
  const geometryXml = placeholder ? '' : `<a:prstGeom prst="${geometry}"><a:avLst/></a:prstGeom>`;
  const lineXml = line ? `<a:ln w="${line.width * EMU}">${solidFill(line.color)}</a:ln>` : placeholder ? '' : '<a:ln><a:noFill/></a:ln>';
  const fillXml = gradient ? gradient : fill ? solidFill(fill) : placeholder ? '' : '<a:noFill/>';
  const list = noBullets ? '<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/></a:lvl1pPr></a:lstStyle>' : '<a:lstStyle/>';
  const body = paragraphs.length || placeholder
    ? `<p:txBody><a:bodyPr wrap="square"${anchor ? ` anchor="${anchor}"` : ''}/>${list}${paragraphs.join('') || '<a:p><a:endParaRPr lang="en-US"/></a:p>'}</p:txBody>`
    : '';
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${placeholder ? 'Placeholder' : 'Shape'} ${id}"/><p:cNvSpPr>${placeholder ? '<a:spLocks noGrp="1"/>' : ''}</p:cNvSpPr>${nv}</p:nvSpPr>`
    + `<p:spPr>${box ? xfrm(box) : ''}${geometryXml}${fillXml}${lineXml}</p:spPr>${body}</p:sp>`;
}

const tree = (shapes) => '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
  + '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
  + shapes.map((item, i) => shape(i + 2, item)).join('') + '</p:spTree>';

const TITLE_BOX = { x: MARGIN, y: 0.4 * INCH, w: WIDTH - 2 * MARGIN, h: 1.1 * INCH };
const BODY_BOX = { x: MARGIN, y: 1.75 * INCH, w: WIDTH - 2 * MARGIN, h: 4.75 * INCH };

function master(uses) {
  const slotOf = (use) => Object.keys(uses).find((slot) => uses[slot] === use);
  const level = (n, size) => `<a:lvl${n}pPr marL="${(n - 1) * 457200 + 228600}" indent="-228600"><a:buFont typeface="Arial"/><a:buChar char="•"/>`
    + `<a:defRPr sz="${size}">${solidFill(scheme('tx1'))}<a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`;
  return XML + `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>`
    + tree([{ box: TITLE_BOX, placeholder: 'type="title"', anchor: 'b' }, { box: BODY_BOX, placeholder: 'type="body" idx="1"' }])
    + '</p:cSld><p:clrMap ' + ['bg1', 'tx1', 'bg2', 'tx2'].map((use) => `${use}="${slotOf(use)}"`).join(' ') + ' accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
    + `<p:sldLayoutIdLst>${LAYOUTS.map((_, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldLayoutIdLst>`
    + `<p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3600">${solidFill(scheme('tx2'))}<a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle>`
    + `<p:bodyStyle>${level(1, 2400)}${level(2, 2000)}${level(3, 1800)}</p:bodyStyle>`
    + `<p:otherStyle><a:lvl1pPr><a:defRPr sz="1800">${solidFill(scheme('tx1'))}<a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
}

const LAYOUTS = [
  ['Title Slide', 'title', [
    { box: { x: MARGIN, y: 0.3 * HEIGHT, w: WIDTH - 2 * MARGIN, h: 0.22 * HEIGHT }, placeholder: 'type="ctrTitle"', anchor: 'b' },
    { box: { x: MARGIN, y: 0.54 * HEIGHT, w: WIDTH - 2 * MARGIN, h: 0.15 * HEIGHT }, placeholder: 'type="subTitle" idx="1"', noBullets: true },
  ]],
  ['Title and Content', 'obj', [{ box: TITLE_BOX, placeholder: 'type="title"' }, { box: BODY_BOX, placeholder: 'idx="1"' }]],
  ['Title Only', 'titleOnly', [{ box: TITLE_BOX, placeholder: 'type="title"' }]],
  ['Blank', 'blank', []],
];
const TITLE_SLIDE = 1, TITLE_ONLY = 3, BLANK = 4; // layout numbers

const layout = ([name, type, shapes]) => XML + `<p:sldLayout ${NS} type="${type}" preserve="1"><p:cSld name="${name}">${tree(shapes)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const slide = (shapes, background = '') => XML + `<p:sld ${NS}><p:cSld>${background && `<p:bg><p:bgPr>${background}<a:effectLst/></p:bgPr></p:bg>`}${tree(shapes)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
const format = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

// --- Slides

function cover(name, t, language) {
  const square = 0.5 * INCH;
  return slide([
    { box: { x: 0, y: 0, w: WIDTH, h: 0.06 * HEIGHT }, fill: scheme('accent1') },
    { placeholder: 'type="ctrTitle"', paragraphs: [paragraph(language, [[name]])] },
    { placeholder: 'type="subTitle" idx="1"', paragraphs: [paragraph(language, [[t.pptx.subtitle]])] },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ box: { x: MARGIN + (n - 1) * 1.2 * square, y: 0.8 * HEIGHT, w: square, h: square }, fill: scheme(`accent${n}`) })),
  ]);
}

// Each theme color with its use and code. The squares take their color from the
// theme, so they follow it if the person changes it.
function guide(colors, uses, t, language) {
  const label = {
    tx1: t.roles.text, bg1: t.roles.background, tx2: t.pptx.titles, bg2: t.roles.surface,
    hlink: t.roles.link, folHlink: t.pptx.visitedLinks,
  };
  const square = 0.5 * INCH, gap = 0.18 * INCH, top = 1.75 * INCH, column = (WIDTH - 2 * MARGIN) / 2;
  const shapes = [{ placeholder: 'type="title"', paragraphs: [paragraph(language, [[t.pptx.guideTitle]])] }];
  THEME_SLOTS.forEach((slot, i) => {
    const x = MARGIN + (i < 6 ? 0 : column), y = top + (i % 6) * (square + gap);
    const name = label[uses[slot] ?? slot] ?? format(t.pptx.chart, { n: slot.slice(-1) });
    shapes.push(
      { box: { x, y, w: square, h: square }, fill: scheme(uses[slot] ?? slot), line: { width: 0.75, color: srgb(OUTLINE) } },
      { box: { x: x + square * 1.3, y, w: column - square * 1.5, h: square }, anchor: 'ctr', paragraphs: [paragraph(language, [
        [name + '  ', { size: 16, bold: true, color: scheme('tx1') }],
        [formatHex(colors[slot]).toUpperCase(), { size: 16, color: scheme('tx1') }],
      ])] },
    );
  });
  shapes.push({ box: { x: MARGIN, y: HEIGHT - 0.75 * INCH, w: WIDTH - 2 * MARGIN, h: 0.45 * INCH }, anchor: 'ctr', paragraphs: [paragraph(language, [[t.pptx.howTo, { size: 14, color: scheme('tx1') }]])] });
  return slide(shapes);
}

// Shapes with a readable text, to copy and paste.
function readyShapesSlide(system, t, language) {
  const rows = readyShapes(system), labelWidth = 1.4 * INCH;
  const width = 1.75 * INCH, height = 0.8 * INCH;
  const gap = (WIDTH - 2 * MARGIN - labelWidth - FAMILIES.length * width) / (FAMILIES.length - 1);
  const shapes = [
    { placeholder: 'type="title"', paragraphs: [paragraph(language, [[t.pptx.shapesTitle]])] },
    { box: { x: MARGIN, y: 1.6 * INCH, w: WIDTH - 2 * MARGIN, h: 0.5 * INCH }, paragraphs: [paragraph(language, [[t.pptx.shapesHint, { size: 16, color: scheme('tx1') }]])] },
  ];
  rows.forEach((row, r) => {
    const y = 3 * INCH + r * (height + 0.5 * INCH);
    shapes.push({ box: { x: MARGIN, y, w: labelWidth, h: height }, anchor: 'ctr', paragraphs: [paragraph(language, [[r ? t.pptx.soft : t.pptx.strong, { size: 16, color: scheme('tx1') }]])] });
    row.forEach(({ family, fill: rgb, label }, i) => shapes.push({
      box: { x: MARGIN + labelWidth + i * (width + gap), y, w: width, h: height }, geometry: 'roundRect', fill: srgb(rgb), anchor: 'ctr',
      paragraphs: [paragraph(language, [[t.roles[family], { size: 18, color: srgb(label) }]], { align: 'ctr' })],
    }));
  });
  return slide(shapes);
}

// The gradient in a shape, and its steps, all in fixed colors, so that they stay the same
// when they are pasted in another presentation.
function gradientSlide(gradient, t, language) {
  const colors = gradientSteps(gradient.from, gradient.to, gradient.count, gradient.mix);
  const width = WIDTH - 2 * MARGIN, gap = 0.12 * INCH, square = (width - gap * (colors.length - 1)) / colors.length;
  return slide([
    { placeholder: 'type="title"', paragraphs: [paragraph(language, [[t.ui.gradient]])] },
    { box: { x: MARGIN, y: 1.75 * INCH, w: width, h: 2.5 * INCH }, gradient: gradientFill(gradient) },
    ...colors.flatMap((rgb, i) => [
      { box: { x: MARGIN + i * (square + gap), y: 4.5 * INCH, w: square, h: 0.7 * INCH }, fill: srgb(rgb), line: { width: 0.75, color: srgb(OUTLINE) } },
      { box: { x: MARGIN + i * (square + gap), y: 5.2 * INCH, w: square, h: 0.4 * INCH }, anchor: 'ctr', paragraphs: [paragraph(language, [[formatHex(rgb).toUpperCase(), { size: 14, color: scheme('tx1') }]], { align: 'ctr' })] },
    ]),
    { box: { x: MARGIN, y: HEIGHT - 1.1 * INCH, w: width, h: 0.7 * INCH }, anchor: 'ctr', paragraphs: [paragraph(language, [[t.pptx.gradientHint, { size: 14, color: scheme('tx1') }]])] },
  ]);
}

// --- File

// t: the interface texts (src/frontend/locales); language: a tag such as 'es-ES',
// for spelling. isDark: the system is a dark version. Returns the bytes of the file.
export function exportPptx(system, { name, t, language = 'en-US', isDark = false, date = new Date() }) {
  const colors = themeColors(system, isDark), uses = USES[isDark ? 'dark' : 'light'];
  const slides = [[cover(name, t, language), TITLE_SLIDE], [guide(colors, uses, t, language), TITLE_ONLY], [readyShapesSlide(system, t, language), TITLE_ONLY]];
  return presentation(slides, { colors, uses, name, language, date });
}

// gradient: { from, to, mix, direction, count }, see gradient.js; count is that of the
// steps. The first slide has it in a shape and the second one as its background. The theme
// is plain, with the way from one color to the other as its accents.
export function exportGradientPptx(gradient, { name, t, language = 'en-US', date = new Date() }) {
  const accents = gradientSteps(gradient.from, gradient.to, 6, gradient.mix);
  const colors = {
    ...Object.fromEntries(Object.entries(PLAIN).map(([slot, hex]) => [slot, parseHex(hex)])),
    ...Object.fromEntries(accents.map((rgb, i) => [`accent${i + 1}`, rgb])),
  };
  const slides = [[gradientSlide(gradient, t, language), TITLE_ONLY], [slide([], gradientFill(gradient)), BLANK]];
  return presentation(slides, { colors, uses: USES.light, name, language, date });
}

const PLAIN = { dk1: '#1c1c1c', lt1: '#ffffff', dk2: '#404040', lt2: '#f0f0f0', hlink: '#1f4e9e', folHlink: '#6b3fa0' };

function presentation(slides, { colors, uses, name, language, date }) {
  const iso = date.toISOString().replace(/\.\d+Z$/, 'Z');
  const override = (part, type) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-${type}+xml"/>`;
  return zip([
    ['[Content_Types].xml', XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + override('ppt/presentation.xml', 'officedocument.presentationml.presentation.main')
      + override('ppt/slideMasters/slideMaster1.xml', 'officedocument.presentationml.slideMaster')
      + LAYOUTS.map((_, i) => override(`ppt/slideLayouts/slideLayout${i + 1}.xml`, 'officedocument.presentationml.slideLayout')).join('')
      + slides.map((_, i) => override(`ppt/slides/slide${i + 1}.xml`, 'officedocument.presentationml.slide')).join('')
      + override('ppt/theme/theme1.xml', 'officedocument.theme')
      + override('ppt/presProps.xml', 'officedocument.presentationml.presProps')
      + override('ppt/viewProps.xml', 'officedocument.presentationml.viewProps')
      + override('ppt/tableStyles.xml', 'officedocument.presentationml.tableStyles')
      + override('docProps/core.xml', 'package.core-properties')
      + override('docProps/app.xml', 'officedocument.extended-properties')
      + '</Types>'],
    ['_rels/.rels', relationships([
      ['rId1', 'officeDocument', 'ppt/presentation.xml'],
      ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
      ['rId3', 'extended-properties', 'docProps/app.xml'],
    ])],
    ['docProps/core.xml', XML + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
      + `<dc:title>${escape(name)}</dc:title><dc:creator>Coloryard</dc:creator><dc:language>${escape(language)}</dc:language>`
      + `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`],
    ['docProps/app.xml', XML + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Coloryard</Application></Properties>'],
    ['ppt/presentation.xml', XML + `<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>`
      + `<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst>`
      + `<p:sldSz cx="${WIDTH}" cy="${HEIGHT}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', relationships([
      ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
      ...slides.map((_, i) => [`rId${i + 2}`, 'slide', `slides/slide${i + 1}.xml`]),
      ['rId100', 'theme', 'theme/theme1.xml'],
      ['rId101', 'presProps', 'presProps.xml'],
      ['rId102', 'viewProps', 'viewProps.xml'],
      ['rId103', 'tableStyles', 'tableStyles.xml'],
    ])],
    ['ppt/presProps.xml', XML + `<p:presentationPr ${NS}/>`],
    ['ppt/viewProps.xml', XML + `<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`],
    ['ppt/tableStyles.xml', XML + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>'],
    ['ppt/theme/theme1.xml', theme(name, colors)],
    ['ppt/slideMasters/slideMaster1.xml', master(uses)],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', relationships([
      ...LAYOUTS.map((_, i) => [`rId${i + 1}`, 'slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]),
      [`rId${LAYOUTS.length + 1}`, 'theme', '../theme/theme1.xml'],
    ])],
    ...LAYOUTS.flatMap((item, i) => [
      [`ppt/slideLayouts/slideLayout${i + 1}.xml`, layout(item)],
      [`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, relationships([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
    ]),
    ...slides.flatMap(([xml, layoutNumber], i) => [
      [`ppt/slides/slide${i + 1}.xml`, xml],
      [`ppt/slides/_rels/slide${i + 1}.xml.rels`, relationships([['rId1', 'slideLayout', `../slideLayouts/slideLayout${layoutNumber}.xml`]])],
    ]),
  ], date);
}
