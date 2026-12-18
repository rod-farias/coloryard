// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createLibrary } from '../../src/backend/library.js';

async function setUp(t, options) {
  const folder = await fs.mkdtemp(join(tmpdir(), 'coloryard-test-'));
  t.after(() => fs.rm(folder, { recursive: true }));
  let writes = 0;
  globalThis.tjs = { readFile: fs.readFile, rename: fs.rename, writeFile: (...args) => { writes++; return fs.writeFile(...args); } };
  return { folder, library: createLibrary(async () => folder, options), file: join(folder, 'library.json'), countWrites: () => writes };
}

test('there is nothing to read at first, and then what was written', async (t) => {
  const { folder, library } = await setUp(t, { delayMs: 5 });
  assert.equal(await library.read(), null);
  await library.write('{"ñ": "✓"}');
  assert.equal(await library.read(), '{"ñ": "✓"}');
  assert.deepEqual(await fs.readdir(folder), ['library.json']);
});

test('writes close in time become one, with the last text', async (t) => {
  const { library, file, countWrites } = await setUp(t, { delayMs: 20 });
  await Promise.all(['1', '2', '3'].map((text) => library.write(text)));
  assert.equal(await fs.readFile(file, 'utf8'), '3');
  assert.equal(countWrites(), 1);
});

test('closing the app writes what is pending', async (t) => {
  const { library, file } = await setUp(t, { delayMs: 60000 });
  library.write('late');
  await library.flush();
  assert.equal(await fs.readFile(file, 'utf8'), 'late');
  await library.flush(); // nothing left
});

test('a failed write is reported, keeps the old file, and the next one works', async (t) => {
  const { library, file } = await setUp(t, { delayMs: 1 });
  await library.write('old');
  const { rename } = tjs;
  tjs.rename = async () => { throw new Error('disk full'); };
  await assert.rejects(library.write('new'), /disk full/);
  assert.equal(await fs.readFile(file, 'utf8'), 'old');
  tjs.rename = rename;
  await library.write('newer');
  assert.equal(await fs.readFile(file, 'utf8'), 'newer');
});

test('a file that cannot be read is not taken for a missing one', async (t) => {
  const { library, file } = await setUp(t);
  await fs.mkdir(file);
  await assert.rejects(library.read());
});

test('sets a copy aside', async (t) => {
  const { folder, library, file } = await setUp(t);
  await fs.writeFile(file, 'strange');
  const name = await library.setAside();
  assert.match(name, /^library-\d{14}\.json$/);
  assert.equal(await fs.readFile(join(folder, name), 'utf8'), 'strange');
});
