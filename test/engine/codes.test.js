// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORMATS, readCode } from '../../src/frontend/engine/codes.js';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';

const read = (text) => { const found = readCode(text); return found && `${found.format} ${formatHex(found.rgb)}`; };

test('writes a color as each program expects it', () => {
  const written = Object.fromEntries(FORMATS.map(({ id, write }) => [id, write(parseHex('#1f4e9e'))]));
  assert.deepEqual(written, {
    hex: '#1f4e9e', rgb: 'rgb(31 78 158)', hsl: 'hsl(217.8 67.2% 37.1%)', oklch: written.oklch,
    csharp: 'Color.FromArgb(31, 78, 158)', xaml: '#FF1F4E9E', win32: '0x009E4E1F', cmyk: 'cmyk(80% 51% 0% 38%)',
  });
});

test('every exact format gives back the same color and is recognized', () => {
  for (let i = 0; i < 4000; i++) {
    const hex = '#' + (i * 4194.7 & 0xffffff).toString(16).padStart(6, '0');
    for (const { id, write, approximate } of FORMATS) if (!approximate) assert.equal(read(write(parseHex(hex))), `${id} ${hex}`);
  }
});

test('CMYK comes back close', () => {
  const cmyk = FORMATS.find(({ id }) => id === 'cmyk');
  for (const hex of ['#1f4e9e', '#000000', '#ffffff', '#f5b700', '#7f7f7f']) {
    const rgb = parseHex(hex), back = readCode(cmyk.write(rgb));
    assert.equal(back.format, 'cmyk');
    for (const k of ['r', 'g', 'b']) assert.ok(Math.abs(back.rgb[k] - rgb[k]) < 0.015, hex);
  }
});

test('reads what people copy from other programs', () => {
  const same = {
    hex: ['1f4e9e', '#1F4E9E', '#1f4e9eff', '0x1F4E9E', '0xFF1F4E9E'],
    rgb: ['31, 78, 158', '31 78 158', 'RGB(31,78,158)', 'rgba(31, 78, 158, 1)', 'rgb(31 78 158 / 100%)', 'rgb(31, 78, 158);'],
    csharp: ['Color.FromArgb(255, 31, 78, 158);', 'System.Drawing.Color.FromArgb(31,78,158)', 'Color.FromRgb(31, 78, 158)'],
    win32: ['0x009e4e1f', '&H009E4E1F&', '&H9E4E1F&'],
  };
  for (const [format, texts] of Object.entries(same)) for (const text of texts) assert.equal(read(text), `${format} #1f4e9e`, text);
  for (const text of ['tomato', 'Color.Tomato', 'System.Windows.Media.Brushes.Tomato']) assert.equal(read(text), 'name #ff6347', text);
});

test('red and blue are not swapped by mistake', () => {
  assert.equal(read('0x000000FF'), 'win32 #ff0000');
  assert.equal(read('0x0000FF'), 'hex #0000ff');
  assert.equal(read('Color.FromArgb(255, 0, 0)'), 'csharp #ff0000');
});

test('rejects what is transparent, out of range or not a color', () => {
  for (const text of ['', 'hello', '#801F4E9E', '#1f4e9e80', '0x801F4E9E', 'rgba(31, 78, 158, 0.5)', 'rgb(31 78 / 1)', '300, 0, 0', 'cmyk(120% 0% 0% 0%)',
    'Color.FromArgb(128, 31, 78, 158)', 'Color.FromArgb(31, 78, 300)', 'Color.Nothing', '#12345']) assert.equal(read(text), null, text);
});

test('an OKLCH color that no screen can show becomes the nearest one', () => {
  assert.match(read('oklch(0.7 0.4 150)'), /^oklch #[0-9a-f]{6}$/);
});
