// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { exportAse, exportGpl, namedColors } from '../../src/frontend/engine/swatches.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import en from '../../src/frontend/locales/en.js';

const system = buildSystem([parseHex('#1f4e9e'), parseHex('#f5b700')]);
const colors = namedColors(system, { roles: en.roles, chart: 'Chart {n}' });

test('names out of the basic plane take two UTF-16 units in an Adobe swatch file', () => {
  const [swatch] = readAse(exportAse([['Fiel 🎨', colors[0][1]]]));
  assert.equal(swatch.name, 'Fiel 🎨');
});

test('the swatches are the colors of the palette view, with their names', () => {
  assert.equal(colors.length, Object.keys(en.roles).length + 6);
  assert.deepEqual(colors[0], ['Background', system.roles.background]);
  assert.deepEqual(colors.find(([name]) => name === 'Main'), ['Main', system.roles.primary]);
  assert.deepEqual(colors.at(-1), ['Chart 6', system.charts[5]]);
});

test('a GIMP palette has a header and one line for each color', () => {
  const lines = exportGpl(colors, 'Blue\n· Faithful').split('\n');
  assert.deepEqual(lines.slice(0, 4), ['GIMP Palette', 'Name: Blue · Faithful', 'Columns: 6', '#']);
  assert.equal(lines.at(-1), '');
  const swatches = lines.slice(4, -1).map((line) => /^([ \d]{3}) ([ \d]{3}) ([ \d]{3})\t(.+)$/.exec(line));
  assert.equal(swatches.length, colors.length);
  swatches.forEach((match, i) => {
    assert.ok(match, lines[i + 4]);
    const hex = formatHex({ r: match[1] / 255, g: match[2] / 255, b: match[3] / 255 });
    assert.deepEqual([match[4], hex], [colors[i][0], formatHex(colors[i][1])]);
  });
});

// Reads an .ase file as Adobe describes it: a header, then typed blocks with their length.
function readAse(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n));
  assert.equal(ascii(0, 4), 'ASEF');
  assert.deepEqual([view.getUint16(4), view.getUint16(6)], [1, 0]);
  const count = view.getUint32(8), blocks = [];
  let at = 12;
  for (let i = 0; i < count; i++) {
    const type = view.getUint16(at), length = view.getUint32(at + 2), end = at + 6 + length;
    at += 6;
    const block = { type };
    if (type === 0xc001 || type === 1) {
      const units = view.getUint16(at), codes = [];
      for (let k = 0; k < units; k++) codes.push(view.getUint16(at + 2 + 2 * k));
      assert.equal(codes.pop(), 0, 'names end with a zero');
      block.name = String.fromCharCode(...codes);
      at += 2 + 2 * units;
    }
    if (type === 1) {
      block.model = ascii(at, 4);
      block.values = [0, 1, 2].map((k) => view.getFloat32(at + 4 + 4 * k));
      block.kind = view.getUint16(at + 16);
      at += 18;
    }
    assert.equal(at, end, 'each block has its exact length');
    blocks.push(block);
  }
  assert.equal(at, bytes.length);
  return blocks;
}

test('an Adobe swatch file has every color, with its name', () => {
  const swatches = readAse(exportAse(colors));
  assert.equal(swatches.length, colors.length);
  swatches.forEach((block, i) => {
    assert.equal(block.name, colors[i][0]);
    assert.equal(block.model, 'RGB ');
    assert.equal(block.kind, 2);
    const [r, g, b] = block.values;
    assert.equal(formatHex({ r, g, b }), formatHex(colors[i][1]));
  });
});
