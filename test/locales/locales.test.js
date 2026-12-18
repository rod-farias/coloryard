// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';

const entries = (value, path = '') => (typeof value === 'string' ? [[path, value]]
  : Object.entries(value).flatMap(([key, inner]) => entries(inner, `${path}.${key}`)));

test('English and Spanish have the same texts, none of them empty', () => {
  assert.deepEqual(entries(es).map(([path]) => path), entries(en).map(([path]) => path));
  for (const [path, text] of [...entries(en), ...entries(es)]) assert.ok(text.trim(), path);
});
