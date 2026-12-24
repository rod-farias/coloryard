// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { exportOxt } from '../../src/frontend/engine/libreoffice.js';
import { namedColors } from '../../src/frontend/engine/swatches.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import es from '../../src/frontend/locales/es.js';
import { assertWellFormed, texts, unzip } from './files.js';

const DATE = new Date(2026, 11, 24, 12, 0, 0);
const colors = namedColors(buildSystem([parseHex('#1f4e9e')]), { roles: es.roles, chart: es.exports.chart });
const extension = (name, date = DATE) => texts(unzip(exportOxt(colors, name, { language: 'es', date })));

test('the extension has its description, its paths and the palette, all well-formed', () => {
  const files = extension('Azul & <fiel> "uno"');
  assert.deepEqual([...files.keys()], ['META-INF/manifest.xml', 'description.xml', 'Paths.xcu', 'palette/Azul & -fiel- -uno-.soc']);
  for (const [name, text] of files) assertWellFormed(text, name);
  assert.match(files.get('META-INF/manifest.xml'), /full-path="Paths.xcu" manifest:media-type="application\/vnd.sun.star.configuration-data"/);
  assert.match(files.get('Paths.xcu'), /<node oor:name="Palette" oor:op="fuse">\s*<node oor:name="InternalPaths">\s*<node oor:name="%origin%\/palette" oor:op="fuse"\/>/);
  assert.match(files.get('description.xml'), /<name lang="es">Azul &amp; &lt;fiel&gt; &quot;uno&quot;<\/name>/);
});

test('the palette has every color, with its name', () => {
  const palette = extension('Azul · Fiel').get('palette/Azul · Fiel.soc');
  const found = [...palette.matchAll(/<draw:color draw:name="([^"]+)" draw:color="(#[0-9a-f]{6})"\/>/g)].map(([, name, hex]) => [name, hex]);
  assert.deepEqual(found, colors.map(([name, rgb]) => [name, formatHex(rgb)]));
  assert.ok(found.some(([name]) => name === 'Éxito'));
});

test('a palette exported again replaces the one installed, and others live beside it', () => {
  const identifier = (files) => /<identifier value="(org\.coloryard\.palette\.[0-9a-f]{8})"\/>/.exec(files.get('description.xml'))[1];
  const version = (files) => Number(/<version value="1\.(\d+)"\/>/.exec(files.get('description.xml'))[1]);
  const first = extension('Azul · Fiel'), again = extension('Azul · Fiel', new Date(2026, 11, 25)), other = extension('Rojo · Fiel');
  assert.equal(identifier(again), identifier(first));
  assert.ok(version(again) > version(first));
  assert.notEqual(identifier(other), identifier(first));
});
