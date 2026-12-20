// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeFileName, toBase64 } from '../../src/frontend/files.js';

test('base64 matches the standard one, also past one chunk', () => {
  for (const length of [0, 1, 2, 3, 0x8000, 0x8000 * 2 + 5]) {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 31) % 256);
    assert.equal(toBase64(bytes), Buffer.from(bytes).toString('base64'), String(length));
  }
});

test('file names lose only what some system refuses', () => {
  assert.equal(safeFileName('Azul · Fiel'), 'Azul · Fiel');
  assert.equal(safeFileName('Q1/Q2: "ventas" <2026>?'), 'Q1-Q2- -ventas- -2026--');
  assert.equal(safeFileName(' .hidden. '), 'hidden');
  assert.equal(safeFileName('...'), 'Coloryard');
});
