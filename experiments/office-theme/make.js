// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes the samples in src/frontend/files/, compressed as Office does. Needs LibreOffice.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { exportPptx, themeColors, THEME_SLOTS } from '../../src/frontend/engine/pptx.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import { crc32 } from '../../src/frontend/engine/zip.js';
import en from '../../src/frontend/locales/en.js';

const out = new URL('src/frontend/files/', import.meta.url).pathname;
const box = mkdtempSync(join(tmpdir(), 'office-theme-'));

// Compressed, and with the sizes also after the data, as some programs write them.
function pack(files) {
  const locals = [], index = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text), packed = deflateRawSync(data), title = Buffer.from(name);
    const sizes = Buffer.alloc(12);
    [crc32(data), packed.length, data.length].forEach((value, i) => sizes.writeUInt32LE(value, i * 4));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 6); local.writeUInt16LE(8, 8); local.writeUInt16LE(title.length, 26);
    const after = Buffer.concat([Buffer.from([0x50, 0x4b, 7, 8]), sizes]);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(8, 8); entry.writeUInt16LE(8, 10);
    sizes.copy(entry, 16); entry.writeUInt16LE(title.length, 28); entry.writeUInt32LE(offset, 42);
    locals.push(local, title, packed, after); index.push(entry, title);
    offset += 30 + title.length + packed.length + 16;
  }
  const directory = Buffer.concat(index), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
const convert = (file, filter) => execFileSync('soffice', [`-env:UserInstallation=file://${box}/profile`, '--headless', '--convert-to', filter, '--outdir', join(box, 'out'), file], { stdio: 'pipe' });

const system = buildSystem(['#0b6e4f', '#f2a541', '#7b2cbf'].map(parseHex));
const colors = themeColors(system), hexes = THEME_SLOTS.map((slot) => formatHex(colors[slot]));
const plain = join(box, 'coloryard.pptx');
writeFileSync(plain, exportPptx(system, { name: 'Bosque · Ñandú', t: en, date: new Date(2026, 11, 24) }));
copyFileSync(plain, join(out, 'stored.pptx'));
convert(plain, 'pptx:Impress MS PowerPoint 2007 XML');
copyFileSync(join(box, 'out/coloryard.pptx'), join(out, 'libreoffice.pptx'));
convert(plain, 'potx:Impress MS PowerPoint 2007 XML Template');
copyFileSync(join(box, 'out/coloryard.potx'), join(out, 'libreoffice.potx'));
writeFileSync(join(box, 'note.txt'), 'A sample.\n');
convert(join(box, 'note.txt'), 'docx:MS Word 2007 XML');
copyFileSync(join(box, 'out/note.docx'), join(out, 'libreoffice.docx'));
writeFileSync(join(box, 'table.csv'), 'a,b\n1,2\n');
convert(join(box, 'table.csv'), 'xlsx:Calc MS Excel 2007 XML');
copyFileSync(join(box, 'out/table.xlsx'), join(out, 'libreoffice.xlsx'));

// A theme as Office writes it, with the colors of the system and in its own folders.
const rels = (list) => `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([kind, target], i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${kind}" Target="${target}"/>`).join('')}</Relationships>`;
const theme = `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="T"><a:themeElements><a:clrScheme name="Made by hand"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>${THEME_SLOTS.slice(2).map((slot, i) => `<a:${slot}><a:srgbClr val="${hexes[i + 2].slice(1).toUpperCase()}"/></a:${slot}>`).join('')}</a:clrScheme></a:themeElements></a:theme>`;
writeFileSync(join(out, 'by-hand.thmx'), pack([
  ['_rels/.rels', rels([['officeDocument', 'theme/theme/themeManager.xml']])],
  ['theme/theme/themeManager.xml', '<a:themeManager xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>'],
  ['theme/theme/_rels/themeManager.xml.rels', rels([['theme', 'theme1.xml']])],
  ['theme/theme/theme1.xml', theme],
]));
writeFileSync(join(out, 'dark.pptx'), pack([
  ['_rels/.rels', rels([['officeDocument', '/ppt/presentation.xml']])],
  ['ppt/presentation.xml', '<p/>'],
  ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['theme', 'theme/theme1.xml']])],
  ['ppt/slideMasters/slideMaster1.xml', '<p:sldMaster><p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2"/></p:sldMaster>'],
  ['ppt/theme/theme1.xml', theme],
]));

// Documents with colors used in known places, for used.js. In each, the colors expected
// are worked out by hand: 3 for each fill, 2 for each paragraph of text, 1 for a line.
const [accent1, accent2, accent3] = hexes.slice(4);
const slot = (name) => `<a:solidFill><a:schemeClr val="${name}"/></a:solidFill>`, own = (hex) => `<a:solidFill><a:srgbClr val="${hex}"/></a:solidFill>`;
const shape = (props, text = '', ph = '', style = '') => `<p:sp><p:nvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr>${props}</p:spPr>${style}<p:txBody><a:lstStyle/>${text}</p:txBody></p:sp>`;
const line = (props, text) => `<a:p><a:r><a:rPr>${props}</a:rPr><a:t>${text}</a:t></a:r></a:p>`;
const slides = (name, body, extra = '') => `<p:${name} ${extra}><p:cSld>${body}</p:cSld>`;
writeFileSync(join(out, 'used.pptx'), pack([
  ['_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml']])],
  ['ppt/presentation.xml', '<p:presentation/>'],
  ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['slide', 'slides/slide1.xml'], ['theme', 'theme/theme1.xml']])],
  ['ppt/theme/theme1.xml', theme],
  ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['theme', '../theme/theme1.xml']])],
  ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
  ['ppt/slides/_rels/slide1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['chart', '../charts/chart1.xml'], ['diagramDrawing', '../diagrams/drawing1.xml']])],
  // A piece of a colorful SmartArt, as PowerPoint writes it: it paints #14b8b7.
  ['ppt/diagrams/drawing1.xml', '<dsp:drawing><dsp:spTree><dsp:sp><dsp:spPr><a:solidFill><a:srgbClr val="196B24"><a:hueOff val="3087872"/><a:satOff val="18534"/><a:lumOff val="14119"/><a:alphaOff val="0"/></a:srgbClr></a:solidFill></dsp:spPr></dsp:sp></dsp:spTree></dsp:drawing>'],
  // A background, a band that every slide shows, and the color of the titles.
  ['ppt/slideMasters/slideMaster1.xml', slides('sldMaster', `<p:bg><p:bgPr>${slot('bg1')}</p:bgPr></p:bg><p:spTree>${shape(own('112233'))}${shape(own('ABCDEF'), line(own('ABCDEF'), 'Click to edit'), '<p:ph type="body"/>')}</p:spTree>`)
    + `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2"/><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr>${slot('accent3')}</a:defRPr></a:lvl1pPr></p:titleStyle></p:txStyles></p:sldMaster>`],
  ['ppt/slideLayouts/slideLayout1.xml', slides('sldLayout', `<p:spTree>${shape('', '', '<p:ph type="ctrTitle"/>')}</p:spTree>`) + '</p:sldLayout>'],
  ['ppt/slides/slide1.xml', slides('sld', `<p:spTree>${[
    shape('', line('', 'The title'), '<p:ph type="ctrTitle"/>'),
    // Fill, line and text from the style, as in a shape just drawn in PowerPoint.
    shape('', line('', 'New'), '', '<p:style><a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="50000"/></a:schemeClr></a:lnRef><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></p:style>'),
    shape(own('E63946') + '<a:ln><a:noFill/></a:ln>', line(own('E63946'), 'One') + line(own('E63946'), ' ')),
    shape('<a:solidFill><a:srgbClr val="FEDCBA"><a:alpha val="20000"/></a:srgbClr></a:solidFill>'),
    // The outline of no width does not count.
    shape(own('E63946') + `<a:ln w="0">${own('203864')}</a:ln>`),
  ].join('')}</p:spTree>`) + '</p:sld>'],
  ['ppt/charts/chart1.xml', `<c:chartSpace><c:ser><c:spPr>${slot('accent2')}</c:spPr></c:ser><c:ser><c:spPr><a:ln>${own('2A9D8F')}</a:ln></c:spPr></c:ser></c:chartSpace>`],
]));
const run = (props, text) => `<w:r><w:rPr>${props}</w:rPr><w:t>${text}</w:t></w:r>`;
writeFileSync(join(out, 'used.docx'), pack([
  ['_rels/.rels', rels([['officeDocument', 'word/document.xml']])],
  ['word/_rels/document.xml.rels', rels([['styles', 'styles.xml'], ['theme', 'theme/theme1.xml'], ['header', 'header1.xml']])],
  ['word/theme/theme1.xml', theme],
  ['word/styles.xml', `<w:styles><w:style w:type="paragraph" w:default="1" w:styleId="Normal"/><w:style w:type="paragraph" w:styleId="Heading1"><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="123456" w:themeColor="accent1" w:themeShade="BF"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:basedOn w:val="Heading1"/></w:style>
    <w:style w:type="table" w:styleId="Grid"><w:tblStylePr w:type="firstRow"><w:rPr><w:color w:val="FFFFFF" w:themeColor="background1"/></w:rPr><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="123456" w:themeFill="accent2"/></w:tcPr></w:tblStylePr><w:tblStylePr w:type="lastRow"><w:tcPr><w:shd w:fill="ABCDEF"/></w:tcPr></w:tblStylePr></w:style></w:styles>`],
  ['word/header1.xml', `<w:hdr><w:p>${run('<w:color w:val="2A9D8F"/>', 'Header')}</w:p></w:hdr>`],
  ['word/document.xml', `<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${run('', 'A heading')}</w:p><w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${run('', 'Another')}</w:p>
    <w:p>${run('', 'Plain, ')}${run('<w:color w:val="E63946"/><w:highlight w:val="yellow"/>', 'red')}${run('<w:color w:val="E63946"/>', ' and more red')}</w:p>
    <w:tbl><w:tblPr><w:tblStyle w:val="Grid"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0"/></w:tblPr><w:tr><w:tc><w:tcPr><w:shd w:fill="E63946"/></w:tcPr><w:p>${run('', 'White by the style')}</w:p></w:tc><w:tc><w:p>${run('<w:color w:val="2A9D8F"/>', 'Its own')}</w:p></w:tc></w:tr><w:tr><w:tc><w:p>${run('', 'Plain')}</w:p></w:tc></w:tr></w:tbl></w:body></w:document>`],
]));
writeFileSync(join(out, 'used.xlsx'), pack([
  ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
  ['xl/workbook.xml', '<workbook/>'],
  ['xl/_rels/workbook.xml.rels', rels([['worksheet', 'worksheets/sheet1.xml'], ['theme', 'theme/theme1.xml'], ['styles', 'styles.xml']])],
  ['xl/theme/theme1.xml', theme],
  ['xl/styles.xml', '<styleSheet><fonts><font><color theme="1"/></font><font><color rgb="FFE63946"/></font></fonts><fills><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor theme="4" tint="0.4"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor indexed="17"/></patternFill></fill><fill><patternFill patternType="lightGray"><fgColor rgb="FF880E4F"/><bgColor rgb="FFF8BBD0"/></patternFill></fill></fills>'
    + '<borders><border><left/></border><border><left style="thin"><color rgb="FF827717"/></left><right style="thin"><color rgb="FF827717"/></right><top style="thin"><color auto="1"/></top><bottom><color rgb="FFABCDEF"/></bottom></border></borders>'
    + '<cellStyleXfs><xf fontId="1" fillId="3"/></cellStyleXfs><cellXfs><xf fontId="0" fillId="0"/><xf fontId="1" fillId="2"/><xf fontId="0" fillId="3"/><xf fontId="0" fillId="4"/><xf fontId="0" fillId="0" borderId="1"/></cellXfs></styleSheet>'],
  // Four painted cells with red text, one green without text and one plain. Below, one with
  // a pattern, one with borders and four headings of a table, one with red text of its own.
  ['xl/worksheets/sheet1.xml', `<worksheet><sheetData><row>${[1, 2, 3, 4].map((n) => `<c r="A${n}" s="1"><v>${n}</v></c>`).join('')}<c r="A5" s="2"/><c r="A6"><v>6</v></c></row><row><c r="A7" s="3"/><c r="B7" s="4"/></row><row><c r="Z9"><v>1</v></c><c r="AA9"><v>2</v></c><c r="AB9"><v>3</v></c><c r="AC9" s="1"><v>4</v></c></row></sheetData></worksheet>`],
  ['xl/worksheets/_rels/sheet1.xml.rels', rels([['table', '../tables/table1.xml']])],
  ['xl/tables/table1.xml', '<table ref="Z9:AC12"><tableColumns count="4"/><tableStyleInfo name="TableStyleMedium3" showRowStripes="1"/></table>'],
]));
// The shades of accent 1: half the light, 25 % darker and 40 % lighter.
const used = {
  'used.pptx': { '#e63946': 8, [accent1]: 3, '#591d8c': 1, [accent2]: 3, '#2a9d8f': 3, '#112233': 3, '#ffffff': 5, [accent3]: 2, '#14b8b7': 3 },
  'used.docx': { '#5c218f': 4, '#000000': 4, '#e63946': 5, '#ffff00': 3, [accent2]: 3, '#ffffff': 2, '#2a9d8f': 4 },
  // In Excel, by the root of the number of cells: five painted and with red text, three white.
  'used.xlsx': { '#ae78e0': 3 * Math.sqrt(5), '#e63946': 2 * Math.sqrt(5), '#008000': 3, '#000000': 2, [accent2]: 6, '#ffffff': 2 * Math.sqrt(3), '#880e4f': 3, '#f8bbd0': 3, '#827717': 1 },
};
writeFileSync(join(out, 'broken.pptx'), readFileSync(join(out, 'libreoffice.pptx')).subarray(0, 3000));
writeFileSync(join(out, 'old.ppt'), Buffer.from('d0cf11e0a1b11ae10000', 'hex'));

// Of the Word and Excel samples, what unzip, a program apart, sees in their theme.
const outside = (file, path) => {
  const xml = execFileSync('unzip', ['-p', join(out, file), path], { encoding: 'utf8' });
  return [...xml.slice(xml.indexOf('clrScheme'), xml.lastIndexOf('clrScheme')).matchAll(/lastClr="(\w{6})"|srgbClr val="(\w{6})"/g)].map(([, a, b]) => '#' + (a ?? b).toLowerCase());
};
const system2 = ['#000000', '#ffffff', ...hexes.slice(2)];
const entries = {
  'stored.pptx': hexes, 'libreoffice.pptx': hexes, 'libreoffice.potx': hexes, 'by-hand.thmx': system2, 'dark.pptx': system2,
  'used.pptx': system2, 'used.docx': system2, 'used.xlsx': system2,
  'libreoffice.docx': outside('libreoffice.docx', 'word/theme/theme1.xml'), 'libreoffice.xlsx': outside('libreoffice.xlsx', 'xl/theme/theme1.xml'),
};
writeFileSync(join(out, 'expected.js'), `// SPDX-License-Identifier: GPL-3.0-or-later\n// Written by make.js\nexport const EXPECTED = {\n${Object.entries(entries).map(([name, list]) => `  '${name}': ${JSON.stringify(list)},`).join('\n')}\n  'broken.pptx': new Error('not a ZIP file'),\n  'old.ppt': new Error('old Office format, or protected with a password'),\n};\n// What each color of the documents with known colors weighs\nexport const USED = ${JSON.stringify(used, null, 2)};\n`);
rmSync(box, { recursive: true });
