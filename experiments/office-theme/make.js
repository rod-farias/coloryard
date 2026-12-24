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
  'libreoffice.docx': outside('libreoffice.docx', 'word/theme/theme1.xml'), 'libreoffice.xlsx': outside('libreoffice.xlsx', 'xl/theme/theme1.xml'),
};
writeFileSync(join(out, 'expected.js'), `// SPDX-License-Identifier: GPL-3.0-or-later\n// Written by make.js\nexport const EXPECTED = {\n${Object.entries(entries).map(([name, list]) => `  '${name}': ${JSON.stringify(list)},`).join('\n')}\n  'broken.pptx': new Error('not a ZIP file'),\n  'old.ppt': new Error('old Office format, or protected with a password'),\n};\n`);
rmSync(box, { recursive: true });
