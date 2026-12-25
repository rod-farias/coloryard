// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { formatHex } from '../../src/frontend/engine/color.js';
import { readOffice } from '../../src/frontend/engine/office/office.js';
import { drawingShade, excelShade, wordShade } from '../../src/frontend/engine/office/shades.js';
import { MAX_PART, openZip } from '../../src/frontend/engine/office/unzip.js';
import { exportPptx } from '../../src/frontend/engine/pptx.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import { parseHex } from '../../src/frontend/engine/color.js';
import { zip } from '../../src/frontend/engine/zip.js';
import en from '../../src/frontend/locales/en.js';
import { deck, letter, rels, table, theme } from './office-files.js';

const file = (parts, name = 'a.pptx') => new File([zip(parts)], name);
const read = async (parts, name) => {
  const { found, chosen, notice } = await readOffice(file(parts, name));
  return { found, chosen: chosen.map(formatHex), notice, weights: Object.fromEntries(found.map(({ rgb, weight }) => [formatHex(rgb), Number(weight.toFixed(3))])) };
};
const change = (parts, path, edit) => parts.map(([name, text]) => [name, name === path ? edit(text) : text]);
const OFFICE = ['0E2841', 'E8E8E8', '156082', 'E97132', '196B24', '0F9ED5', 'A02B93', '4EA72E', '467886', '96607D'];

test('slides: shapes, text, charts, SmartArt and what the master gives', async () => {
  const { weights, chosen, notice } = await read(deck);
  assert.deepEqual(weights, { '#e63946': 8, '#ffffff': 5, '#7b2cbf': 3, '#cf840d': 3, '#2a9d8f': 3, '#112233': 3, '#14b8b7': 3, '#0b6e4f': 2, '#591d8c': 1 });
  assert.equal(chosen[0], '#e63946');
  assert.equal(notice, null);
});

test('Word: styles, tables, marked text and headers', async () => {
  const { weights } = await read(letter, 'a.docx');
  assert.deepEqual(weights, { '#e63946': 5, '#5c218f': 4, '#000000': 4, '#2a9d8f': 4, '#cf840d': 3, '#ffffff': 2, '#ffff00': 1.5 });
});

test('the highlighter counts once for each paragraph and less than the text', async () => {
  const runs = ['one ', 'two ', 'three'].map((text) => `<w:r><w:rPr><w:color w:val="C830CC"/><w:highlight w:val="blue"/></w:rPr><w:t>${text}</w:t></w:r>`).join('');
  const { weights, chosen } = await read(change(letter, 'word/document.xml', () => `<w:document><w:body><w:p>${runs}</w:p></w:body></w:document>`), 'a.docx');
  assert.deepEqual([weights['#c830cc'], weights['#0000ff']], [2, 1.5]);
  assert.equal(chosen.at(-1), '#0000ff');
});

test('Excel: cells by the root of their number, patterns, borders and table styles', async () => {
  const { weights } = await read(table, 'a.xlsx');
  assert.deepEqual(weights, { '#ae78e0': 6.708, '#cf840d': 6, '#e63946': 4.472, '#ffffff': 3.464, '#008000': 3, '#880e4f': 3, '#f8bbd0': 3, '#000000': 2, '#827717': 1 });
});

test('the names say from which theme color each one comes', async () => {
  const { found } = await read(table, 'a.xlsx');
  assert.deepEqual(found[0].names, ['accent1 lighter']);
  assert.deepEqual(found.find(({ rgb }) => formatHex(rgb) === '#e63946').names, []);
});

test('of the shades of one theme color, only the most used is chosen; black and white are not', async () => {
  // A long text in black, two shades of accent 1 and a direct green.
  const run = (color, times) => `<w:p><w:r><w:rPr>${color}</w:rPr><w:t>x</w:t></w:r></w:p>`.repeat(times);
  const { chosen, weights } = await read(change(letter, 'word/document.xml', () => `<w:document><w:body>${run('', 20)}${run('<w:color w:val="000000" w:themeColor="accent1"/>', 3)}`
    + `${run('<w:color w:val="000000" w:themeColor="accent1" w:themeTint="66"/>', 5)}${run('<w:color w:val="0B6E4F"/>', 2)}</w:body></w:document>`), 'a.docx');
  assert.equal(weights['#000000'], 40);
  assert.equal(chosen.length, 3); // with the green of the header
  assert.equal(chosen[1], '#0b6e4f');
  assert.ok(!chosen.includes('#7b2cbf') && weights['#7b2cbf'] === 6);
});

test('a document without colors of its own gives those of its theme, and says so', async () => {
  const plain = [
    ['_rels/.rels', rels([['officeDocument', 'word/document.xml']])],
    ['word/_rels/document.xml.rels', rels([['theme', 'theme/theme1.xml']])],
    ['word/document.xml', '<w:document><w:body><w:p><w:r><w:t>Plain</w:t></w:r></w:p></w:body></w:document>'],
  ];
  const brand = await read([...plain, ['word/theme/theme1.xml', theme('63219C', 'FFFFFF', '7B2CBF', 'CF840D', '0B6E4F', 'DA5788', '0095DB', 'A21C10', '7B2CBF', '653E00')]], 'a.docx');
  assert.equal(brand.notice, 'theme');
  assert.deepEqual(brand.chosen, ['#7b2cbf', '#cf840d', '#0b6e4f']);
  const standard = await read([...plain, ['word/theme/theme1.xml', theme(...OFFICE)]], 'a.docx');
  assert.equal(standard.notice, 'standard');
  assert.equal(standard.chosen[0], '#156082');
  const none = await read(plain, 'a.docx');
  assert.deepEqual([none.chosen, none.notice], [['#000000'], null]);
});

test('a theme file and a template without slides give their theme', async () => {
  const colors = theme('63219C', 'FFFFFF', '7B2CBF', 'CF840D', '0B6E4F', 'DA5788', '0095DB', 'A21C10', '7B2CBF', '653E00');
  const alone = await read([['_rels/.rels', rels([['officeDocument', 'theme/theme/themeManager.xml']])], ['theme/theme/themeManager.xml', '<a:themeManager/>'],
    ['theme/theme/_rels/themeManager.xml.rels', rels([['theme', 'theme1.xml']])], ['theme/theme/theme1.xml', colors]], 'a.thmx');
  assert.deepEqual([alone.notice, alone.chosen[0]], ['theme', '#7b2cbf']);
  const template = await read(change(deck, 'ppt/_rels/presentation.xml.rels', () => rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['theme', 'theme/theme1.xml']])), 'a.potx');
  assert.deepEqual([template.notice, template.chosen[0]], ['theme', '#7b2cbf']);
});

test('the presentation that Coloryard exports is read again', async () => {
  const system = buildSystem(['#0b6e4f', '#f2a541', '#7b2cbf'].map(parseHex));
  const { found, notice } = await readOffice(new File([exportPptx(system, { name: 'A', t: en, date: new Date(2026, 11, 25) })], 'a.pptx'));
  const hexes = found.map(({ rgb }) => formatHex(rgb));
  for (const rgb of system.charts) assert.ok(hexes.includes(formatHex(rgb)), formatHex(rgb));
  assert.equal(notice, null);
});

test('what cannot be read says why', async () => {
  const old = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  await assert.rejects(readOffice(new File([old], 'Old.PPT')), { reason: 'old' });
  await assert.rejects(readOffice(new File([old], 'secret.pptx')), { reason: 'protected' });
  for (const bytes of [new Uint8Array(), new Uint8Array(3), new TextEncoder().encode('hello, this is not a ZIP file'), zip(deck).subarray(0, 900), zip([['a.txt', 'a']])]) {
    await assert.rejects(readOffice(new File([bytes], 'a.pptx')), (error) => error.reason === undefined);
  }
});

test('compressed parts are read, and one that unpacks to too much is cut or refused', async () => {
  // A ZIP with one compressed part, from the stored one.
  const packed = (text) => {
    const data = Buffer.from(text), body = deflateRawSync(data), bytes = Buffer.from(zip([['a', new Uint8Array(body)]]));
    const index = bytes.readUInt32LE(bytes.length - 6);
    bytes.writeUInt16LE(8, 8); bytes.writeUInt16LE(8, index + 10);
    bytes.writeUInt32LE(crc32(data), index + 16); bytes.writeUInt32LE(data.length, index + 24);
    return new Blob([bytes]);
  };
  assert.equal(await (await openZip(packed('ñandú'))).text('a'), 'ñandú');
  const huge = await openZip(packed('x'.repeat(MAX_PART * 3)));
  await assert.rejects(huge.text('a'), /too large/);
  const { length } = await huge.text('a', true);
  assert.ok(length >= MAX_PART && length < MAX_PART * 2);
});

test('shades of a theme color, as seen in each program', () => {
  assert.equal(excelShade('#c0504d', 0.39997558519241921), '#da9694');
  assert.equal(excelShade('#4f81bd', -0.499984740745262), '#244062');
  assert.equal(drawingShade('#4f81bd', [['shade', 50000]]), '#385d8a');
  assert.equal(drawingShade('#4f81bd', [['lumMod', 75000]]), '#376092');
  // A piece of a colorful SmartArt.
  assert.equal(drawingShade('#196b24', [['hueOff', 3087872], ['satOff', 18534], ['lumOff', 14119]]), '#14b8b7');
  // The color that Word saved, unless it is of another theme.
  assert.equal(wordShade('#4f81bd', { shade: 'BF' }, '#365f91'), '#365f91');
  assert.equal(wordShade('#4f81bd', { shade: 'BF' }, '#123456'), '#376092');
});
