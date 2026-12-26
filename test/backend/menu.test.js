// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { removeOwnMenuEntry } from '../../src/backend/menu.js';

const INSTALLED = '/usr/lib/coloryard/coloryard';

async function isKept(t, { exePath, opens }) {
  const homeDir = await fs.mkdtemp(join(tmpdir(), 'coloryard-test-'));
  t.after(() => fs.rm(homeDir, { recursive: true }));
  const folder = join(homeDir, '.local/share/applications');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(join(folder, 'an.app.desktop'), `[Desktop Entry]\nExec="/x/launcher" --open "/run/x" "${opens}" %u\n`);
  globalThis.tjs = { exePath, homeDir, env: {}, readFile: fs.readFile, remove: fs.rm };
  await removeOwnMenuEntry('an.app');
  return (await fs.readdir(folder)).length === 1;
}

test('an installed copy removes the menu entry that tinyjs wrote for it', async (t) => {
  assert.equal(await isKept(t, { exePath: INSTALLED, opens: INSTALLED }), false);
});

test('the entry of another copy stays, and so does the one of a copy that is not installed', async (t) => {
  const portable = '/home/ana/coloryard/coloryard';
  assert.equal(await isKept(t, { exePath: INSTALLED, opens: portable }), true);
  assert.equal(await isKept(t, { exePath: portable, opens: portable }), true);
});

test('no entry is not a problem', async () => {
  globalThis.tjs = { exePath: INSTALLED, homeDir: '/does-not-exist', env: {}, readFile: fs.readFile, remove: fs.rm };
  await removeOwnMenuEntry('an.app');
});
