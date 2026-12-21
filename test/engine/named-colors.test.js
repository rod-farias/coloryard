// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHex } from '../../src/frontend/engine/color.js';
import { findNamed, NAMED_COLORS, nearestNamed, searchNamed } from '../../src/frontend/engine/named-colors.js';
import es from '../../src/frontend/locales/es.js';

const names = (colors) => colors.map(({ css }) => css);

test('the list is complete and has no repeated names', () => {
  assert.equal(new Set(names(NAMED_COLORS)).size, 148);
  assert.equal(NAMED_COLORS.filter(({ dotnet }) => dotnet).length, 141);
  assert.equal(NAMED_COLORS.filter(({ classic }) => classic).length, 16);
  for (const { css, hex } of NAMED_COLORS) assert.match(`${css} ${hex}`, /^[a-z]+ #[0-9a-f]{6}$/);
});

test('names are found however they are written', () => {
  for (const text of ['DarkSlateBlue', 'dark slate blue', ' darkslateblue ']) assert.equal(findNamed(text).hex, '#483d8b', text);
  assert.equal(findNamed('darkslategrey').dotnet, null);
  assert.equal(findNamed('notacolor'), null);
});

test('a color gets its exact names, or the one most like it', () => {
  const near = (hex) => { const { names: found, exact } = nearestNamed(parseHex(hex)); return [...names(found), exact]; };
  assert.deepEqual(near('#00ffff'), ['aqua', 'cyan', true]);
  assert.deepEqual(near('#ff6347'), ['tomato', true]);
  assert.deepEqual(near('#ff6448'), ['tomato', false]);
});

test('the search looks at names, codes and everyday names', () => {
  const search = (text) => names(searchNamed(text, es.colorNames));
  assert.equal(search('').length, 148);
  assert.equal(search('blue')[0], 'blue');
  assert.ok(search('blue').includes('darkslateblue'));
  assert.ok(search('azul').includes('navy'));
  assert.deepEqual(search('#ff6347'), ['tomato']);
  assert.deepEqual(search('zzz'), []);
});
