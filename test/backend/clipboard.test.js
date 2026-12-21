// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readImage } from '../../src/backend/clipboard.js';

// Reads a clipboard with `content`, and tells which files were removed.
async function read(content, { size = 3 } = {}) {
  const removed = [];
  globalThis.tjs = {
    stat: async () => ({ size }),
    readFile: async () => Uint8Array.from([0, 137, 255]),
    remove: async (path) => { removed.push(path); },
  };
  const result = await readImage({ read: async () => content }).catch((error) => error);
  return { result, removed };
}

test('a copied image is read, and its temporary file is removed', async () => {
  assert.deepEqual(await read({ kind: 'image', image: '/tmp/a/clip.png' }),
    { result: { name: 'clip.png', base64: 'AIn/' }, removed: ['/tmp/a/clip.png'] });
});

test('a copied file is read and never removed', async () => {
  assert.deepEqual(await read({ kind: 'files', paths: ['C:\\Logos\\one.svg', 'C:\\Logos\\two.svg'] }),
    { result: { name: 'one.svg', base64: 'AIn/' }, removed: [] });
});

test('text and an empty clipboard are told apart', async () => {
  assert.equal((await read({ kind: 'text', text: 'hello' })).result, 'text');
  assert.equal((await read({ kind: 'empty' })).result, null);
});

test('an enormous image is refused, and its temporary file is removed too', async () => {
  const { result, removed } = await read({ kind: 'image', image: '/tmp/a/clip.png' }, { size: 1e9 });
  assert.ok(result instanceof Error);
  assert.deepEqual(removed, ['/tmp/a/clip.png']);
});
