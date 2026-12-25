// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { exportTokens } from '../../src/frontend/engine/css.js';
import { buildDark } from '../../src/frontend/engine/dark.js';
import { distance } from '../../src/frontend/engine/found.js';
import { MAX_FOUND, readPaletteFile } from '../../src/frontend/engine/palette-file.js';
import { MAX_SIZE, moreColors } from '../../src/frontend/engine/stylesheet.js';
import { exportAse, exportGpl, namedColors } from '../../src/frontend/engine/swatches.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';

const read = async (content) => {
  const { found, chosen, notice } = await readPaletteFile(new File([content], 'palette'));
  return { found, notice, chosen: chosen.map(formatHex), hexes: found.map(({ rgb }) => formatHex(rgb)), names: found.map(({ names }) => names.join(' + ')) };
};
const gpl = (...hexes) => exportGpl(hexes.map((hex) => ['Untitled', parseHex(hex)]), 'Test');

// Swatches as Adobe writes them: in a group, with any color model.
function ase(...swatches) {
  const u16 = (v) => [v >> 8, v & 255], u32 = (v) => [...u16(v >>> 16), ...u16(v & 0xffff)];
  const f32 = (v) => { const view = new DataView(new ArrayBuffer(4)); view.setFloat32(0, v); return [...new Uint8Array(view.buffer)]; };
  const name = (text) => [...u16(text.length + 1), ...[...text].flatMap((char) => u16(char.charCodeAt(0))), 0, 0];
  const block = (type, body) => [...u16(type), ...u32(body.length), ...body];
  const colors = swatches.map(([label, model, ...values]) => block(1, [...name(label), ...Buffer.from(model), ...values.flatMap(f32), 0, 0]));
  return Uint8Array.from([...Buffer.from('ASEF'), 0, 1, 0, 0, ...u32(colors.length + 2), ...block(0xc001, name('Group')), ...colors.flat(), ...block(0xc002, [])]);
}

test('what Coloryard exports is read again, and its main color goes first', async () => {
  const system = buildSystem([parseHex('#1f4e9e'), parseHex('#f5b700')]);
  const main = [system.roles.primary, system.roles.accent].map(formatHex);
  for (const { roles } of [en, es]) {
    const colors = namedColors(system, { roles, chart: 'Chart {n}' });
    const expected = [...new Set(colors.map(([, rgb]) => formatHex(rgb)))];
    for (const file of [exportGpl(colors, 'Blue'), exportAse(colors)]) {
      const { hexes, chosen, notice, names } = await read(file);
      assert.deepEqual(hexes, expected);
      assert.ok(names[0].startsWith(roles.background));
      assert.deepEqual(chosen.slice(0, 2), main);
      assert.deepEqual(notice, []);
    }
  }
  const tokens = await read(exportTokens(system, buildDark(system), 'Blue'));
  assert.deepEqual(tokens.chosen.slice(0, 2), main);
  assert.ok(tokens.names.some((name) => name.split(' + ').includes('color.primary')));
  assert.ok(moreColors(tokens.found, []).error, 'the colors of states are known by their names');
});

test('a short palette is taken whole and in its order, without repeated colors', async () => {
  const { chosen, hexes, notice, names } = await read(gpl('#eeeeee', '#1f4e9e', '#1f4e9e', '#1f4e9f', '#f5b700'));
  assert.deepEqual(chosen, ['#eeeeee', '#1f4e9e', '#1f4e9f', '#f5b700']);
  assert.deepEqual([hexes, notice, names.join('')], [chosen, [], '']);
});

test('of a long palette without names, vivid colors that look different, and a notice', async () => {
  const { chosen, notice } = await read(gpl('#ffffff', '#fff9c4', '#ffeb3b', '#fbc02d', '#e53935', '#d32f2f', '#1e88e5', '#1976d2', '#43a047', '#fafafa', '#212121'));
  assert.equal(chosen[0], '#e53935');
  assert.ok(chosen.slice(1, 3).some((hex) => ['#1e88e5', '#1976d2'].includes(hex)) && chosen.includes('#43a047'), chosen.join());
  assert.deepEqual(chosen.slice(3), ['#fafafa', '#212121']);
  assert.deepEqual(notice, ['unranked']);
  const grays = await read(gpl('#111111', '#333333', '#555555', '#777777', '#999999', '#bbbbbb'));
  assert.ok(grays.chosen.length >= 1);
});

test('GIMP palettes: comments, names with spaces, columns and transparency', async () => {
  const text = 'GIMP Palette\r\nName: x\r\nColumns: 0\r\n# 1 2 3\r\n 31  78 158\tNavy blue 2\r\n0 0 0\r\n300 1 1 bad\r\n';
  assert.deepEqual((({ hexes, names }) => [hexes, names])(await read(text)), [['#1f4e9e', '#000000'], ['Navy blue 2', '']]);
  const alpha = 'GIMP Palette\nChannels: RGBA\n#\n255 0 0 255 Red\n0 255 0 128 Glass\n0 0 255 255\n';
  assert.deepEqual((({ hexes, names }) => [hexes, names])(await read(alpha)), [['#ff0000', '#0000ff'], ['Red', '']]);
  assert.deepEqual((await read(Buffer.from('GIMP Palette\n#\n1 2 3 Marrón\n', 'latin1'))).names, ['Marrón']);
});

test('Adobe swatches: groups and every color model', async () => {
  const { hexes, names, notice } = await read(ase(['Red', 'RGB ', 1, 0, 0], ['Cyan', 'CMYK', 1, 0, 0, 0], ['Gray', 'Gray', 0.5], ['Paper', 'LAB ', 1, 0, 0], ['Lab red', 'LAB ', 0.5429, 80.8, 69.89]));
  assert.deepEqual(hexes.slice(0, 4), ['#ff0000', '#00b9f2', '#808080', '#ffffff']);
  assert.match(names.join(), /^Red.*,Cyan,Gray,Paper/);
  // Pure red is Lab 54.29 80.8 69.89 with a D50 white.
  const last = hexes.length === 4 ? '#ff0000' : hexes[4];
  assert.ok(parseHex(last).r > 0.99 && parseHex(last).g < 0.02 && parseHex(last).b < 0.02, last);
  assert.deepEqual(notice, ['approximate']);
});

test('a name that only repeats the code of the color is left out', async () => {
  assert.deepEqual((await read(ase(['#f00', 'RGB ', 1, 0, 0], ['White #FFFFFF', 'RGB ', 1, 1, 1]))).names, ['', 'White #FFFFFF']);
});

test('CMYK colors look as printed, not neon', async () => {
  // Swatches of Illustrator, named with their color on the screen.
  const inks = [['#21ad79', 0.78, 0.05, 0.71, 0], ['#a9e4a2', 0.34, 0, 0.48, 0], ['#fe476e', 0, 0.87, 0.38, 0], ['#212121', 0.72, 0.66, 0.65, 0.73], ['#ffffff', 0, 0, 0, 0]];
  const { found } = await read(ase(...inks.map(([hex, ...values]) => [hex, 'CMYK', ...values])));
  inks.forEach(([hex], i) => assert.ok(distance(found[i], { rgb: parseHex(hex) }) < 0.04, `${hex} ${formatHex(found[i].rgb)}`));
});

test('LibreOffice palettes, with escaped names', async () => {
  const soc = `<?xml version="1.0"?><ooo:color-table xmlns:draw="d"><!-- a --><draw:color draw:name="R&amp;D &#8220;x&#x201d;" draw:color="#18A303"/>
    <draw:color draw:color='#023f62' draw:name='Blue 0'/><draw:color draw:name="bad"/></ooo:color-table>`;
  const { hexes, names } = await read(soc);
  assert.deepEqual([hexes, names], [['#18a303', '#023f62'], ['R&D “x”', 'Blue 0']]);
});

test('design tokens: types, references, color spaces and older files', async () => {
  const { hexes, names } = await read(JSON.stringify({
    color: {
      $type: 'color',
      blue: { 500: { $value: { colorSpace: 'srgb', components: [31 / 255, 78 / 255, 158 / 255] } } },
      brand: { $value: '{color.blue.500}' },
      loop: { $value: '{color.loop}' }, lost: { $value: '{color.none}' },
      glass: { $value: { colorSpace: 'srgb', components: [1, 0, 0], alpha: 0.5 } },
      wide: { $value: { colorSpace: 'display-p3', components: [1, 0, 0], hex: '#ff0000' } },
      green: { $value: { colorSpace: 'hsl', components: [120, 100, 50] } },
      black: { $value: { colorSpace: 'oklch', components: [0, 0, 'none'] } },
    },
    size: { small: { $type: 'dimension', $value: '4px' } },
    old: { value: '#ABCDEF', type: 'color' }, solid: { value: '#123456ff', type: 'color' }, wrong: { value: 'red-ish', type: 'color' },
  }));
  assert.deepEqual(hexes, ['#1f4e9e', '#ff0000', '#00ff00', '#000000', '#abcdef', '#123456']);
  assert.equal(names[0], 'color.blue.500 + color.brand');
});

test('older design tokens: without a type in a group of colors, and with short references', async () => {
  const old = await read(JSON.stringify({
    color: { base: { red: { value: '#d32f2f' }, sky: { value: 'rgb(3, 169, 244)' } }, brand: { value: '{color.base.sky.value}' }, note: { value: 'not a color' } },
    size: { value: '#111111' }, // not in a group of colors
  }));
  assert.deepEqual([old.hexes, old.names], [['#d32f2f', '#03a9f4'], ['color.base.red', 'color.base.sky + color.brand']]);

  const color = (value) => ({ value, type: 'color' });
  const global = Object.fromEntries(['#777777', '#d32f2f', '#1976d2', '#388e3c', '#c2185b', '#00796b'].map((hex, i) => ['c' + i, color(hex)]));
  const short = await read(JSON.stringify({ global, light: { primary: color('{c5}') } }));
  assert.deepEqual([short.chosen[0], short.notice], ['#00796b', []]);
  // Two tokens end alike: it is not known which one is meant. Nor in a circle.
  const unclear = await read(JSON.stringify({ a: { x: color('#d32f2f') }, b: { x: color('#1976d2') }, c: { primary: color('{x}'), y: color('{z}'), z: color('{y}') } }));
  assert.deepEqual([unclear.hexes, unclear.names], [['#d32f2f', '#1976d2'], ['a.x', 'b.x']]);
});

test('limits, and files that are not palettes', async () => {
  const many = gpl(...Array.from({ length: MAX_FOUND + 1 }, (_, i) => `#${(i * 97 + 1).toString(16).padStart(6, '0')}`));
  const { found, notice } = await read(many);
  assert.equal(found.length, MAX_FOUND);
  assert.deepEqual(notice, ['unranked', 'many']);
  await assert.rejects(readPaletteFile({ size: MAX_SIZE + 1, arrayBuffer: () => assert.fail('it was opened') }), { reason: 'large' });
  for (const bad of ['', 'hello', '{ "a": ', '<svg/>', 'ASEF', ase(['Red', 'RGB ', 1, 0, 0]).subarray(0, 40)]) await assert.rejects(read(bad), String(bad));
  assert.deepEqual((await read('{ "name": "x", "list": [1] }')).found, []);
});
