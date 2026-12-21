// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseHex } from '../../src/frontend/engine/color.js';
import { cssVariables } from '../../src/frontend/engine/css.js';
import { HARMONIES } from '../../src/frontend/engine/harmonies.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import { DEFICIENCIES } from '../../src/frontend/engine/vision.js';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';
import * as mockups from '../../src/frontend/mockups.js';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('the app and the package have the same version', () => {
  assert.equal(JSON.parse(read('tinyjs.json')).version, JSON.parse(read('package.json')).version);
});

test('every text that the page asks for exists', () => {
  const keys = [...read('src/frontend/index.html').matchAll(/data-(?:text|label)="(\w+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 5);
  for (const key of keys) assert.equal(typeof en.ui[key], 'string', key);
});

test('mockups have all their texts and use only known color variables', () => {
  for (const { sample } of [en, es]) for (const draw of Object.values(mockups)) assert.doesNotMatch(draw(sample), /undefined/);
  for (const draw of Object.values(mockups)) {
    assert.doesNotMatch(draw(en.sample), /picture/);
    assert.equal(draw(en.sample, true).match(/class="m-picture"/g).length, 1);
  }
  const known = new Set(cssVariables(buildSystem([parseHex('#1f4e9e')])).map(([name]) => name));
  for (const [, name] of read('src/frontend/mockups.css').matchAll(/var\((--[\w-]+)/g)) assert.ok(known.has(name), name);
});

test('images go on a color of the system', () => {
  const { roles } = buildSystem([parseHex('#1f4e9e')]);
  for (const draw of Object.values(mockups)) assert.ok(roles[/data-on="(\w+)"/.exec(draw(en.sample, true))[1]]);
});

test('every combination and kind of vision has its texts', () => {
  assert.deepEqual(Object.keys(en.harmonies), Object.keys(HARMONIES));
  assert.deepEqual(Object.keys(en.vision).sort(), [...DEFICIENCIES].sort());
});

test('the roles shown to people exist in the system', () => {
  const { roles } = buildSystem([parseHex('#1f4e9e')]);
  for (const role of Object.keys(en.roles)) assert.ok(roles[role], role);
});
