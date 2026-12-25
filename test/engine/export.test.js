// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { cssVariables, exportCss, exportTailwind, exportTokens } from '../../src/frontend/engine/css.js';
import { buildDark } from '../../src/frontend/engine/dark.js';
import { readPaletteFile } from '../../src/frontend/engine/palette-file.js';
import { randomColor } from '../../src/frontend/engine/random.js';
import { readStylesheet } from '../../src/frontend/engine/stylesheet.js';
import { buildSystem } from '../../src/frontend/engine/system.js';

const LIGHT = buildSystem([parseHex('#1f4e9e')]), DARK = buildDark(LIGHT);
const inHex = (system) => cssVariables(system).map(([name, rgb]) => [name, formatHex(rgb)]);
// The rules of a style sheet, without comments: [selector, [[property, value]]].
const rules = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selector, body]) => [selector.trim(), body.split(';').map((line) => line.trim()).filter(Boolean).map((line) => line.split(': '))]);

test('the CSS has every role and chart color, light and dark, by the system or by data-theme', () => {
  const css = exportCss(LIGHT, DARK), found = rules(css);
  assert.deepEqual(found.map(([selector]) => selector), [':root', ':root:not([data-theme="light"])', ':root[data-theme="dark"]']);
  assert.deepEqual(found.map(([, body]) => body), [LIGHT, DARK, DARK].map((system, i) => [['color-scheme', i ? 'dark' : 'light'], ...inHex(system)]));
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\n {2}:root:not\(\[data-theme="light"\]\) \{/);
  assert.equal(css.split('{').length, css.split('}').length);
  assert.equal(inHex(LIGHT).length, Object.keys(LIGHT.roles).length + 6);
  assert.match(css, /--color-primary: #1f4e9e;/);
});

test('Tailwind has the light colors in its theme, and the dark ones as in the CSS', () => {
  const css = exportCss(LIGHT, DARK), tailwind = exportTailwind(LIGHT, DARK), [theme] = rules(tailwind);
  assert.deepEqual(theme, ['@theme', inHex(LIGHT)]);
  const dark = (text) => text.slice(text.indexOf('/* Dark'));
  assert.equal(dark(tailwind), dark(css));
});

test('the design tokens have both versions, with the names of the CSS', () => {
  const { $description, color, dark } = JSON.parse(exportTokens(LIGHT, DARK, 'Blue · Faithful'));
  assert.equal($description, 'Blue · Faithful');
  for (const [group, system] of [[color, LIGHT], [dark.color, DARK]]) {
    assert.equal(group.$type, 'color');
    const tokens = Object.entries(group).filter(([name]) => name !== '$type');
    assert.deepEqual(tokens.map(([name, { $value }]) => ['--color-' + name, $value.hex]), inHex(system));
    for (const [, { $value }] of tokens) {
      const [r, g, b] = $value.components;
      assert.deepEqual([$value.colorSpace, formatHex({ r, g, b })], ['srgb', $value.hex]);
    }
  }
});

test('what is exported for the web gives the light main color when it is read again', async () => {
  assert.equal(formatHex(readStylesheet(exportCss(LIGHT, DARK) + 'a { background: var(--color-primary); }').chosen[0]), '#1f4e9e');
  for (const hex of ['#1f4e9e', '#f5b700', '#2b2b2b', '#0b6e4f']) {
    const light = buildSystem([parseHex(hex)]);
    const { chosen } = await readPaletteFile(new File([exportTokens(light, buildDark(light), 'A')], 'a.json'));
    assert.deepEqual(chosen.slice(0, 2).map(formatHex), [light.roles.primary, light.roles.accent].map(formatHex));
  }
});

test('random colors are neither too pale, too dark nor too gray', () => {
  for (const a of [0, 0.5, 1]) for (const b of [0, 1]) for (let h = 0; h < 1; h += 0.05) {
    const values = [a, b, h], { l, c } = rgbToOklch(randomColor(() => values.shift()));
    assert.ok(l > 0.44 && l < 0.71 && c > 0.06, `${l} ${c}`);
  }
});
