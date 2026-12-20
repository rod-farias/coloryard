// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds a small PowerPoint file whose theme holds a Coloryard palette, with three
// slides to check how each program reads it. Plain JavaScript, no Node APIs.
import { zip } from './zip.js';

// The 12 slots of an Office color scheme, in the order the schema requires.
export const SLOTS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
const SLOT_NAMES = {
  dk1: 'Text/Background Dark 1', lt1: 'Text/Background Light 1', dk2: 'Text/Background Dark 2', lt2: 'Text/Background Light 2',
  accent1: 'Accent 1', accent2: 'Accent 2', accent3: 'Accent 3', accent4: 'Accent 4', accent5: 'Accent 5', accent6: 'Accent 6',
  hlink: 'Hyperlink', folHlink: 'Followed Hyperlink',
};
// How slides refer to the slots: the master maps bg1/tx1/bg2/tx2 onto lt1/dk1/lt2/dk2.
const SCHEME_NAME = { dk1: 'tx1', lt1: 'bg1', dk2: 'tx2', lt2: 'bg2' };

const EMU = 12700; // per point
const WIDTH = 12192000, HEIGHT = 6858000; // 16:9
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hex = (color) => color.replace('#', '').toUpperCase();
const scheme = (slot) => `<a:schemeClr val="${SCHEME_NAME[slot] ?? slot}"/>`;
const srgb = (color) => `<a:srgbClr val="${hex(color)}"/>`;
const fill = (color) => `<a:solidFill>${color}</a:solidFill>`;

function relationships(list) {
  return XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
    list.map(([id, type, target, external]) => `<Relationship Id="${id}" Type="${type.startsWith('http') ? type : `${REL}/${type}`}" Target="${escape(target)}"${external ? ' TargetMode="External"' : ''}/>`).join('')
  }</Relationships>`;
}

function theme(name, colors) {
  const solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  return XML + `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escape(name)}"><a:themeElements>`
    + `<a:clrScheme name="${escape(name)}">${SLOTS.map((slot) => `<a:${slot}>${srgb(colors[slot])}</a:${slot}>`).join('')}</a:clrScheme>`
    + '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>'
    + '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
    + `<a:fmtScheme name="Office"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst>`
    + `<a:lnStyleLst>${[6350, 12700, 19050].map((w) => `<a:ln w="${w}">${solid}</a:ln>`).join('')}</a:lnStyleLst>`
    + `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>`
    + `<a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>`
    + '</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
}

const xfrm = ({ x, y, w, h }) => `<a:xfrm><a:off x="${Math.round(x)}" y="${Math.round(y)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm>`;

function paragraph(text, { size, color, bold, link } = {}) {
  const props = [size && `sz="${size * 100}"`, bold && 'b="1"'].filter(Boolean).join(' ');
  const inner = (color ? fill(color) : '') + (link ? `<a:hlinkClick r:id="${link}"/>` : '');
  return `<a:p><a:r><a:rPr lang="en-US" ${props} dirty="0">${inner}</a:rPr><a:t>${escape(text)}</a:t></a:r></a:p>`;
}

// A shape. `placeholder` makes it a placeholder; `style` gives it the style that
// PowerPoint puts on a newly inserted shape, coloured with that accent.
function shape(id, { box, placeholder, fillColor, line, paragraphs = [], anchor, style, noBullets }) {
  const ph = placeholder ? `<p:nvPr><p:ph ${placeholder}/></p:nvPr>` : '<p:nvPr/>';
  const geometry = placeholder ? '' : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
  const fills = (fillColor ? fill(fillColor) : '') + (line ? `<a:ln w="${line.width * EMU}">${fill(line.color)}</a:ln>` : '');
  const styleXml = style ? `<p:style><a:lnRef idx="2"><a:schemeClr val="${style}"><a:shade val="50000"/></a:schemeClr></a:lnRef><a:fillRef idx="1"><a:schemeClr val="${style}"/></a:fillRef><a:effectRef idx="0"><a:schemeClr val="${style}"/></a:effectRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>` : '';
  const body = paragraphs.length || placeholder
    ? `<p:txBody><a:bodyPr wrap="square"${anchor ? ` anchor="${anchor}"` : ''} lIns="91440" rIns="91440"/>${noBullets ? '<a:lstStyle><a:lvl1pPr marL="0" indent="0"><a:buNone/></a:lvl1pPr></a:lstStyle>' : '<a:lstStyle/>'}${paragraphs.join('') || '<a:p><a:endParaRPr lang="en-US"/></a:p>'}</p:txBody>` : '';
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${placeholder ? 'Placeholder' : 'Shape'} ${id}"/><p:cNvSpPr>${placeholder ? '<a:spLocks noGrp="1"/>' : ''}</p:cNvSpPr>${ph}</p:nvSpPr>`
    + `<p:spPr>${box ? xfrm(box) : ''}${geometry}${fills}</p:spPr>${styleXml}${body}</p:sp>`;
}

const tree = (shapes) => '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
  + '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
  + shapes.map((s, i) => shape(i + 2, s)).join('') + '</p:spTree>';

const MARGIN = 457200 * 1.25;
const TITLE_BOX = { x: MARGIN, y: 365125, w: WIDTH - 2 * MARGIN, h: 1325563 };
const BODY_BOX = { x: MARGIN, y: 1825625, w: WIDTH - 2 * MARGIN, h: 4351338 };

function master() {
  const level = (n, size) => `<a:lvl${n}pPr marL="${(n - 1) * 457200 + 228600}" indent="-228600"><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="${size}"><a:solidFill>${scheme('dk1')}</a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`;
  return XML + `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>`
    + tree([{ box: TITLE_BOX, placeholder: 'type="title"' }, { box: BODY_BOX, placeholder: 'type="body" idx="1"' }])
    + '</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
    + '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/><p:sldLayoutId id="2147483651" r:id="rId3"/></p:sldLayoutIdLst>'
    + `<p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4000"><a:solidFill>${scheme('dk2')}</a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle>`
    + `<p:bodyStyle>${level(1, 2400)}${level(2, 2000)}${level(3, 1800)}</p:bodyStyle>`
    + `<p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"><a:solidFill>${scheme('dk1')}</a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
}

const LAYOUTS = [
  ['Title Slide', 'title', [
    { box: { x: MARGIN, y: HEIGHT * 0.3, w: WIDTH - 2 * MARGIN, h: HEIGHT * 0.22 }, placeholder: 'type="ctrTitle"', anchor: 'b' },
    { box: { x: MARGIN, y: HEIGHT * 0.54, w: WIDTH - 2 * MARGIN, h: HEIGHT * 0.15 }, placeholder: 'type="subTitle" idx="1"', noBullets: true },
  ]],
  ['Title and Content', 'obj', [{ box: TITLE_BOX, placeholder: 'type="title"' }, { box: BODY_BOX, placeholder: 'idx="1"' }]],
  ['Title Only', 'titleOnly', [{ box: TITLE_BOX, placeholder: 'type="title"' }]],
];

const layout = ([name, type, shapes]) => XML + `<p:sldLayout ${NS} type="${type}" preserve="1"><p:cSld name="${name}">${tree(shapes)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const slide = (shapes) => XML + `<p:sld ${NS}><p:cSld>${tree(shapes)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

// Cover: everything takes its colors from the theme.
function coverSlide(name) {
  return slide([
    { box: { x: 0, y: 0, w: WIDTH, h: HEIGHT * 0.06 }, fillColor: scheme('accent1') },
    { placeholder: 'type="ctrTitle"', paragraphs: [paragraph(name)] },
    { placeholder: 'type="subTitle" idx="1"', paragraphs: [paragraph('Theme colors exported by Coloryard')] },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ box: { x: MARGIN + (n - 1) * 0.6 * 914400, y: HEIGHT * 0.8, w: 0.5 * 914400, h: 0.5 * 914400 }, fillColor: scheme(`accent${n}`) })),
  ]);
}

// Check: each slot twice, through the theme (left) and as a fixed color (right).
// If the program reads the theme, both squares match.
function checkSlide(colors) {
  const rowHeight = 0.42 * 914400, top = 1.35 * 914400, column = (WIDTH - 2 * MARGIN) / 2;
  const shapes = [{ box: { ...TITLE_BOX, h: 0.9 * 914400 }, placeholder: 'type="title"', paragraphs: [paragraph('Theme check: both squares should match')] }];
  SLOTS.forEach((slot, i) => {
    const x = MARGIN + (i < 6 ? 0 : column), y = top + (i % 6) * rowHeight * 1.25;
    const outline = { width: 0.75, color: srgb('#808080') };
    shapes.push(
      { box: { x, y, w: rowHeight, h: rowHeight }, fillColor: scheme(slot), line: outline },
      { box: { x: x + rowHeight * 1.1, y, w: rowHeight, h: rowHeight }, fillColor: srgb(colors[slot]), line: outline },
      { box: { x: x + rowHeight * 2.3, y, w: column - rowHeight * 2.4, h: rowHeight }, anchor: 'ctr', paragraphs: [paragraph(`${SLOT_NAMES[slot]} · ${hex(colors[slot])}`, { size: 14, color: srgb('#000000') })] },
    );
  });
  shapes.push({ box: { x: MARGIN, y: HEIGHT - 0.8 * 914400, w: WIDTH - 2 * MARGIN, h: 0.5 * 914400 }, paragraphs: [paragraph('A link in the hyperlink color', { size: 16, link: 'rId2' })] });
  return slide(shapes);
}

// Shapes as PowerPoint inserts them: accent fill, Light 1 text.
function shapesSlide() {
  const size = 1.6 * 914400, gap = (WIDTH - 2 * MARGIN - 6 * size) / 5;
  return slide([
    { placeholder: 'type="title"', paragraphs: [paragraph('New shapes: accent fill, Light 1 text')] },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ box: { x: MARGIN + (n - 1) * (size + gap), y: 2.6 * 914400, w: size, h: size }, style: `accent${n}`, anchor: 'ctr', paragraphs: [`<a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="en-US" sz="2000" dirty="0"/><a:t>Text ${n}</a:t></a:r></a:p>`] })),
  ]);
}

// colors: { slot: '#rrggbb' } for every slot in SLOTS.
export function buildPptx(name, colors, date = new Date()) {
  const slides = [coverSlide(name), checkSlide(colors), shapesSlide()];
  const iso = date.toISOString().replace(/\.\d+Z$/, 'Z');
  const override = (part, type) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-${type}+xml"/>`;
  const files = [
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
      + `<dc:title>${escape(name)}</dc:title><dc:creator>Coloryard</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`],
    ['docProps/app.xml', XML + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Coloryard</Application></Properties>'],
    ['ppt/presentation.xml', XML + `<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>`
      + `<p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst>`
      + `<p:sldSz cx="${WIDTH}" cy="${HEIGHT}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', relationships([
      ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
      ...slides.map((_, i) => [`rId${i + 2}`, 'slide', `slides/slide${i + 1}.xml`]),
      ['rId10', 'theme', 'theme/theme1.xml'],
      ['rId11', 'presProps', 'presProps.xml'],
      ['rId12', 'viewProps', 'viewProps.xml'],
      ['rId13', 'tableStyles', 'tableStyles.xml'],
    ])],
    ['ppt/presProps.xml', XML + `<p:presentationPr ${NS}/>`],
    ['ppt/viewProps.xml', XML + `<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`],
    ['ppt/tableStyles.xml', XML + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>'],
    ['ppt/theme/theme1.xml', theme(name, colors)],
    ['ppt/slideMasters/slideMaster1.xml', master()],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', relationships([
      ...LAYOUTS.map((_, i) => [`rId${i + 1}`, 'slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]),
      [`rId${LAYOUTS.length + 1}`, 'theme', '../theme/theme1.xml'],
    ])],
    ...LAYOUTS.flatMap((item, i) => [
      [`ppt/slideLayouts/slideLayout${i + 1}.xml`, layout(item)],
      [`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, relationships([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])],
    ]),
    ...slides.flatMap((xml, i) => [
      [`ppt/slides/slide${i + 1}.xml`, xml],
      [`ppt/slides/_rels/slide${i + 1}.xml.rels`, relationships([
        ['rId1', 'slideLayout', `../slideLayouts/slideLayout${[1, 3, 3][i]}.xml`],
        ...(i === 1 ? [['rId2', 'hyperlink', 'https://example.com/', true]] : []),
      ])],
    ]),
  ];
  return zip(files, date);
}
