// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fromBase64, saveFile } from '../../src/backend/files.js';

const BYTES = Uint8Array.from({ length: 256 }, (_, i) => i);
const BASE64 = Buffer.from(BYTES).toString('base64');

test('base64 gives back every byte', () => {
  assert.deepEqual(fromBase64(BASE64), BYTES);
  assert.deepEqual(fromBase64(''), new Uint8Array());
});

test('the file goes where the person chose, and the name comes back', async (t) => {
  const folder = await fs.mkdtemp(join(tmpdir(), 'coloryard-test-'));
  t.after(() => fs.rm(folder, { recursive: true }));
  globalThis.tjs = { writeFile: fs.writeFile };
  const asked = [];
  const dialog = { saveFile: async (options) => { asked.push(options); return join(folder, 'Azul · Fiel.pptx'); } };
  assert.equal(await saveFile(dialog, { name: 'Azul · Fiel', type: 'pptx', base64: BASE64 }), 'Azul · Fiel.pptx');
  assert.deepEqual(asked, [{ types: ['pptx'], name: 'Azul · Fiel' }]);
  assert.deepEqual(new Uint8Array(await fs.readFile(join(folder, 'Azul · Fiel.pptx'))), BYTES);
});

test('nothing is written when the person cancels', async () => {
  globalThis.tjs = { writeFile: () => assert.fail('wrote a file') };
  assert.equal(await saveFile({ saveFile: async () => null }, { name: 'A', type: 'pptx', base64: BASE64 }), null);
});
