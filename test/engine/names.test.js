// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHex } from '../../src/frontend/engine/color.js';
import { COLOR_NAMES, colorName, uniqueName } from '../../src/frontend/engine/names.js';
import en from '../../src/frontend/locales/en.js';

test('colors get their everyday name', () => {
  const expected = {
    red: 'ff0000 d7263d a11111', orange: 'ff8000 d9622b', brown: '7f3f1d 5a3210 6c4c00 987000', yellow: 'ffff00 f5b700 f2b84b',
    green: '00ff00 2e8b57 427a16', teal: '00ffff 008c8c 00adb5', blue: '0000ff 1f4e9e 4a90e2 95b8d1', purple: '7905de 5b3fd6 800080',
    pink: 'ff00ff ff69b4 eac4d5', gray: '808080 393e46', black: '000000 111111', white: 'ffffff',
  };
  for (const [name, codes] of Object.entries(expected)) for (const code of codes.split(' ')) assert.equal(colorName(parseHex(code)), name, code);
  assert.deepEqual(Object.keys(expected).sort(), [...COLOR_NAMES].sort());
  for (const name of COLOR_NAMES) assert.ok(en.colorNames[name], name);
});

test('a repeated name gets the next free number', () => {
  assert.equal(uniqueName('Blue', []), 'Blue');
  assert.equal(uniqueName('Blue', ['Blue']), 'Blue 2');
  assert.equal(uniqueName('Blue', ['Blue', 'Blue 2', 'Blue 3']), 'Blue 4');
  assert.equal(uniqueName('Blue 2', ['Blue 2']), 'Blue 3');
  assert.equal(uniqueName('Brand 2026', ['Brand 2026']), 'Brand 2027');
});
