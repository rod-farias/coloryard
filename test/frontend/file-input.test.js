// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isText, kindOf, toFile } from '../../src/frontend/file-input.js';

test('a pasted image becomes a file with its name, type and bytes', async () => {
  const file = toFile({ name: 'Logo Final.PNG', base64: Buffer.from([0, 137, 255]).toString('base64') });
  assert.deepEqual([file.name, file.type], ['Logo Final.PNG', 'image/png']);
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [0, 137, 255]);
  assert.equal(toFile({ name: 'notes', base64: '' }).type, '');
});

test('text is told apart from files and images', () => {
  assert.ok(isText(['text/plain', 'text/html']));
  for (const types of [['Files'], ['text/uri-list', 'text/plain'], ['text/plain', 'Files'], ['text/html'], []]) assert.ok(!isText(types), types.join());
});

test('a file goes to the image, the style sheet, the Office or the palette reader by its type or its name', () => {
  const kind = (name, type = '') => kindOf({ name, type });
  assert.equal(kind('photo', 'image/jpeg'), 'image');
  assert.equal(kind('Logo.SVG'), 'image');
  assert.equal(kind('site.css', 'text/css'), 'stylesheet');
  for (const name of ['theme.scss', 'old.less', '_colors.sass', 'notes.txt']) assert.equal(kind(name), 'stylesheet', name);
  for (const name of ['deck.pptx', 'Report.DOCX', 'table.xlsm', 'brand.thmx', 'old.ppt']) assert.equal(kind(name), 'office', name);
  for (const name of ['Tango.gpl', 'brand.ASE', 'standard.soc', 'tokens.json']) assert.equal(kind(name), 'palette', name);
  for (const name of ['slides.odp', 'readme', 'css']) assert.equal(kind(name), null, name);
});
