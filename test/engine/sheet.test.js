// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex } from '../../src/frontend/engine/color.js';
import { exportSvg } from '../../src/frontend/engine/sheet.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import en from '../../src/frontend/locales/en.js';
import { assertWellFormed } from './files.js';

const system = buildSystem([parseHex('#1f4e9e'), parseHex('#f5b700')]);
const names = { title: 'Blue & <calm>', subtitle: en.exports.sheetSubtitle, colors: en.ui.colors, charts: en.ui.charts, roles: en.roles, chart: en.exports.chart };

test('the sheet is a well-formed SVG with every color, its name and codes', () => {
  const svg = exportSvg(system, names);
  assertWellFormed(svg, 'sheet.svg');
  assert.match(svg, /<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1200" height="\d+" viewBox="0 0 1200 \d+">/);
  assert.match(svg, /<title>Blue &amp; &lt;calm&gt;<\/title>/);
  const swatches = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="[\d.]+" height="99" rx="10" fill="(#[0-9a-f]{6})"/g)].map(([, hex]) => hex);
  const expected = [...Object.keys(en.roles).map((role) => system.roles[role]), ...system.charts].map(formatHex);
  assert.deepEqual(swatches, expected);
  for (const name of [...Object.values(en.roles), 'Chart 1', 'Chart 6']) assert.ok(svg.includes(`>${name}</text>`), name);
  const { r, g, b } = system.roles.primary;
  assert.ok(svg.includes(`>RGB ${[r, g, b].map((v) => Math.round(v * 255)).join(' ')}</text>`));
});

test('the sheet is painted with the background and text of the palette', () => {
  const svg = exportSvg(system, names);
  assert.ok(svg.includes(`<rect width="100%" height="100%" fill="${formatHex(system.roles.background)}"/>`));
  assert.ok(svg.includes(`fill="${formatHex(system.roles.text)}">Blue &amp; &lt;calm&gt;</text>`));
});
