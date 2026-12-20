// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32 as nodeCrc32 } from 'node:zlib';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { contrastRatio, CONTRAST } from '../../src/frontend/engine/contrast.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { exportPptx, readyShapes, THEME_SLOTS, themeColors } from '../../src/frontend/engine/pptx.js';
import { crc32, zip } from '../../src/frontend/engine/zip.js';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';

const DATE = new Date(2026, 11, 20, 10, 30, 0);
const SYSTEMS = ['#2a6f97', '#f2c14e', '#e4572e', '#76b041', '#888888']
  .flatMap((hex) => buildProposals([parseHex(hex)]).map(({ id, system }) => [`${hex} ${id}`, system]));

// Reads a ZIP through its central directory, checking each entry: name -> bytes.
function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50, 'end of central directory');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map(), decoder = new TextDecoder('utf-8', { fatal: true });
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50, 'central entry');
    const crc = view.getUint32(at + 16, true), size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true), offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    assert.equal(view.getUint32(offset, true), 0x04034b50, `local entry of ${name}`);
    assert.equal(view.getUint16(offset + 8, true), 0, 'stored');
    const start = offset + 30 + view.getUint16(offset + 26, true);
    const data = bytes.subarray(start, start + size);
    assert.equal(nodeCrc32(data), crc, `CRC of ${name}`);
    files.set(name, data);
    at += 46 + nameLength;
  }
  return files;
}

// Fails unless the text is well-formed XML: tags closed in order, entities known.
function assertWellFormed(text, name) {
  const body = text.replace(/^<\?xml[^?]*\?>\s*/, '');
  assert.ok(!/<\?|<!/.test(body), `${name}: no other declarations`);
  const stack = [], tags = [...body.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:]+="[^"<]*")*)\s*(\/?)>/g)];
  assert.equal(tags.length, body.split('<').length - 1, `${name}: a tag that is not well-formed`);
  for (const [tag, closing, tagName, , selfClosing] of tags) {
    if (closing) assert.equal(stack.pop(), tagName, `${name}: ${tag}`);
    else if (!selfClosing) stack.push(tagName);
  }
  assert.deepEqual(stack, [], `${name}: unclosed tags`);
  const outside = body.replace(/<[^>]*>/g, '');
  assert.ok(!/[<>]/.test(outside), `${name}: stray < or >`);
  assert.ok(!/&(?!(amp|lt|gt|quot|apos);)/.test(outside), `${name}: bare &`);
}

const texts = (files) => new Map([...files].map(([name, data]) => [name, new TextDecoder().decode(data)]));

test('the CRC is the standard one', () => {
  for (const text of ['', 'a', 'Coloryard', 'ñandú €'.repeat(50)]) {
    const bytes = new TextEncoder().encode(text);
    assert.equal(crc32(bytes), nodeCrc32(bytes), text);
  }
});

test('a ZIP gives back its files, in order and intact', () => {
  const binary = Uint8Array.from({ length: 300 }, (_, i) => (i * 7) % 256);
  const files = unzip(zip([['a.txt', 'hello'], ['folder/ñ.xml', '<x>ü</x>'], ['data.bin', binary]], DATE));
  assert.deepEqual([...files.keys()], ['a.txt', 'folder/ñ.xml', 'data.bin']);
  assert.equal(new TextDecoder().decode(files.get('folder/ñ.xml')), '<x>ü</x>');
  assert.deepEqual(files.get('data.bin'), binary);
});

test('the theme holds the text, background, surface, link and the six chart colors', () => {
  for (const [label, system] of SYSTEMS) {
    const colors = themeColors(system);
    assert.deepEqual(Object.keys(colors).toSorted(), THEME_SLOTS.toSorted(), label);
    assert.equal(colors.dk1, system.roles.text);
    assert.equal(colors.lt1, system.roles.background);
    assert.equal(colors.lt2, system.roles.surface);
    assert.equal(colors.hlink, system.roles.link);
    assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => colors[`accent${n}`]), system.charts);
    // Titles and links in Dark 2 and both hyperlink colors read on the slide.
    for (const slot of ['dk2', 'hlink', 'folHlink']) {
      assert.ok(contrastRatio(colors[slot], colors.lt1) >= CONTRAST.text, `${label} ${slot}`);
    }
  }
});

test('the shapes ready to copy have readable text', () => {
  for (const [label, system] of SYSTEMS) {
    const rows = readyShapes(system);
    assert.deepEqual(rows.map((row) => row.length), [5, 5]);
    for (const { family, fill, label: text } of rows.flat()) {
      assert.ok(contrastRatio(fill, text) >= CONTRAST.text, `${label} ${family} ${formatHex(fill)} ${formatHex(text)}`);
    }
  }
});

test('the file is a complete, well-formed presentation', () => {
  const [, system] = SYSTEMS[0];
  const files = texts(unzip(exportPptx(system, { name: 'Blue & <calm> "one"', t: en, date: DATE })));
  for (const [name, text] of files) assertWellFormed(text, name);
  assert.equal([...files.keys()][0], '[Content_Types].xml');

  // Every part has a content type, and every relationship points to a part.
  const types = files.get('[Content_Types].xml');
  for (const name of files.keys()) {
    if (name.endsWith('.xml') && name !== '[Content_Types].xml') assert.match(types, new RegExp(`PartName="/${name.replace(/[.[\]]/g, '\\$&')}"`), name);
  }
  for (const [name, text] of files) {
    if (!name.endsWith('.rels')) continue;
    const folder = name.replace(/_rels\/[^/]+$/, '');
    for (const [, target] of text.matchAll(/Target="([^"]+)"/g)) {
      const path = new URL(target, `file:///${folder}`).pathname.slice(1);
      assert.ok(files.has(path), `${name} -> ${target}`);
    }
  }
  assert.equal([...files.keys()].filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length, 3);
  assert.equal([...files.keys()].filter((name) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(name)).length, 4);

  // The theme carries the name and the 12 colors, in the order of the schema.
  const theme = files.get('ppt/theme/theme1.xml'), colors = themeColors(system);
  assert.match(theme, /<a:clrScheme name="Blue &amp; &lt;calm&gt; &quot;one&quot;">/);
  const scheme = [...theme.matchAll(/<a:(\w+)><a:srgbClr val="([0-9A-F]{6})"\/><\/a:\1>/g)].map(([, slot, hex]) => [slot, hex]);
  assert.deepEqual(scheme, THEME_SLOTS.map((slot) => [slot, formatHex(colors[slot]).slice(1).toUpperCase()]));
});

test('the slides are in the language of the interface', () => {
  const [, system] = SYSTEMS[0];
  const slides = (t, language) => {
    const files = texts(unzip(exportPptx(system, { name: 'Azul', t, language, date: DATE })));
    return [1, 2, 3].map((n) => files.get(`ppt/slides/slide${n}.xml`)).join('');
  };
  const spanish = slides(es, 'es-ES');
  for (const text of [es.pptx.subtitle, es.pptx.guideTitle, es.pptx.shapesTitle, es.roles.text, 'Gráficos y formas 6', es.roles.error]) {
    assert.ok(spanish.includes(text), text);
  }
  assert.ok(!spanish.includes(en.pptx.guideTitle));
  assert.match(spanish, /lang="es-ES"/);
  assert.doesNotMatch(spanish, /lang="en-US"/);
});

test('the same palette and date give the same bytes', () => {
  const [, system] = SYSTEMS[1];
  assert.deepEqual(exportPptx(system, { name: 'A', t: en, date: DATE }), exportPptx(system, { name: 'A', t: en, date: DATE }));
});
