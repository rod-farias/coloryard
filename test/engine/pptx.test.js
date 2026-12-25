// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32 as nodeCrc32 } from 'node:zlib';
import { assertWellFormed, texts, unzip } from './files.js';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { contrastRatio, CONTRAST } from '../../src/frontend/engine/contrast.js';
import { buildDark } from '../../src/frontend/engine/dark.js';
import { DIRECTIONS, MIXES, mixColors } from '../../src/frontend/engine/gradient.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { exportGradientPptx, exportPptx, GRADIENT_STOPS, readyShapes, shapeText, THEME_SLOTS, themeColors } from '../../src/frontend/engine/pptx.js';
import { colorDistance } from '../../src/frontend/engine/vision.js';
import { crc32, zip } from '../../src/frontend/engine/zip.js';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';

const DATE = new Date(2026, 11, 20, 10, 30, 0);
const SYSTEMS = ['#2a6f97', '#f2c14e', '#e4572e', '#76b041', '#888888']
  .flatMap((hex) => buildProposals([parseHex(hex)]).map(({ id, system }) => [`${hex} ${id}`, system]));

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

test('in a dark version the background is Dark 1, and the text on it Light 1', () => {
  for (const [label, system] of SYSTEMS) {
    const dark = buildDark(system), colors = themeColors(dark, true);
    assert.deepEqual([colors.dk1, colors.lt1, colors.dk2], [dark.roles.background, dark.roles.text, dark.roles.surface]);
    for (const slot of ['lt1', 'lt2', 'hlink', 'folHlink']) assert.ok(contrastRatio(colors[slot], colors.dk1) >= CONTRAST.text, `${label} ${slot}`);
  }
  const dark = buildDark(SYSTEMS[0][1]);
  const files = texts(unzip(exportPptx(dark, { name: 'A', t: en, isDark: true, date: DATE })));
  assert.match(files.get('ppt/slideMasters/slideMaster1.xml'), /<p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent1"/);
  // Beside each square of the guide, the code of its color.
  const guide = files.get('ppt/slides/slide2.xml');
  assert.ok(guide.indexOf(en.roles.background) < guide.indexOf(formatHex(dark.roles.background).toUpperCase()));
  for (const [name, text] of files) assertWellFormed(text, name);
});

test('a new shape has the text that reads better on the first accent', () => {
  for (const [label, system] of SYSTEMS) for (const isDark of [false, true]) {
    const seen = isDark ? buildDark(system) : system, colors = themeColors(seen, isDark), slot = shapeText(colors);
    const ratio = (name) => contrastRatio(colors[name], colors.accent1);
    assert.ok(ratio(slot) >= CONTRAST.graphics, `${label} ${isDark} ${ratio(slot)}`);
    assert.ok(ratio(slot) >= CONTRAST.text || ratio(slot) === Math.max(ratio('lt1'), ratio('dk1')), label);
    if (ratio('lt1') >= CONTRAST.text) assert.equal(slot, 'lt1', 'as in PowerPoint when it reads');
    const xml = texts(unzip(exportPptx(seen, { name: 'A', t: en, isDark, date: DATE }))).get('ppt/theme/theme1.xml');
    assert.match(xml, new RegExp(`<a:spDef>.*<a:fontRef idx="minor"><a:schemeClr val="${slot}"/></a:fontRef></a:style></a:spDef></a:objectDefaults>`));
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

const GRADIENT = { from: parseHex('#1f4e9e'), to: parseHex('#f5b700'), mix: 'vivid', direction: 'right', count: 7 };

test('a gradient is a fill in a shape and in a background, and its steps are beside it', () => {
  for (const mix of Object.keys(MIXES)) for (const direction of Object.keys(DIRECTIONS)) for (const count of [3, 9]) {
    const files = texts(unzip(exportGradientPptx({ ...GRADIENT, mix, direction, count }, { name: 'A & B', t: es, language: 'es-CL', date: DATE })));
    for (const [name, text] of files) assertWellFormed(text, name);
    const [first, second] = [1, 2].map((n) => files.get(`ppt/slides/slide${n}.xml`)), fill = first.match(/<a:gradFill.*?<\/a:gradFill>/)[0];
    assert.ok(second.includes(`<p:bg><p:bgPr>${fill}<a:effectLst/></p:bgPr></p:bg><p:spTree>`));
    const stops = [...fill.matchAll(/<a:gs pos="(\d+)"><a:srgbClr val="(\w+)"/g)];
    assert.equal(stops.length, GRADIENT_STOPS);
    assert.deepEqual([stops[0], stops.at(-1)].map(([, at, hex]) => [at, hex]), [['0', '1F4E9E'], ['100000', 'F5B700']]);
    assert.match(fill, direction === 'center' ? /<a:path path="circle">/ : /<a:lin ang="\d+"/);
    assert.equal([...first.matchAll(/<a:t>#[0-9A-F]{6}<\/a:t>/g)].length, count);
    assert.ok(first.includes(es.pptx.gradientHint));
    assert.ok(![...files.keys()].includes('ppt/slides/slide3.xml'));
  }
});

test('a gradient has the same angle in CSS and in PowerPoint', () => {
  const words = { 'to right': 90, 'to bottom': 180 };
  for (const [direction, [kind, way]] of Object.entries(DIRECTIONS)) {
    if (kind !== 'linear') continue;
    const slide = texts(unzip(exportGradientPptx({ ...GRADIENT, direction }, { name: 'A', t: en, date: DATE }))).get('ppt/slides/slide1.xml');
    // CSS counts from the top and Office from the right, both clockwise.
    assert.equal(Number(slide.match(/<a:lin ang="(\d+)"/)[1]) / 60000 + 90, words[way] ?? parseFloat(way), direction);
  }
});

test('mixed in RGB between its stops, the gradient looks the same', () => {
  for (const pair of [['#1f4e9e', '#f5b700'], ['#c2185b', '#2e7d32'], ['#ffffff', '#1f4e9e'], ['#1f4e9e', '#d9622b']]) for (const mix of Object.keys(MIXES)) {
    const [from, to] = pair.map(parseHex), spans = GRADIENT_STOPS - 1;
    for (let k = 0; k <= 1; k += 0.01) {
      const i = Math.min(spans - 1, Math.floor(k * spans)), part = k * spans - i;
      const [a, b] = [i, i + 1].map((n) => mixColors(from, to, n / spans, mix));
      const seen = Object.fromEntries(['r', 'g', 'b'].map((c) => [c, a[c] + (b[c] - a[c]) * part]));
      assert.ok(colorDistance(seen, mixColors(from, to, k, mix)) < 0.03, `${pair} ${mix} ${k} ${colorDistance(seen, mixColors(from, to, k, mix))}`);
    }
  }
});
