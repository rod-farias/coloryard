// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isText, toFile } from '../../src/frontend/image-input.js';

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
