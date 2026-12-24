// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { exportCss, exportTailwind, exportTokens } from '../../src/frontend/engine/css.js';
import { randomColor } from '../../src/frontend/engine/random.js';
import { buildSystem } from '../../src/frontend/engine/system.js';

test('the CSS has every role and chart color, once', () => {
  const system = buildSystem([parseHex('#1f4e9e')]), css = exportCss(system);
  const lines = css.split('\n');
  assert.equal(lines[0], ':root {');
  assert.deepEqual(lines.slice(-2), ['}', '']);
  const names = lines.slice(1, -2).map((line) => /^ {2}(--color-[a-z0-9-]+): #[0-9a-f]{6};$/.exec(line)?.[1]);
  assert.ok(names.every(Boolean), css);
  assert.equal(new Set(names).size, Object.keys(system.roles).length + 6);
  assert.match(css, /--color-primary: #1f4e9e;/);
  assert.match(css, new RegExp(`--color-on-primary-fill: ${formatHex(system.roles.onPrimaryFill)};`));
  assert.match(css, /--color-chart-6: /);
});

test('Tailwind and the design tokens have the same colors as the CSS', () => {
  const system = buildSystem([parseHex('#1f4e9e')]), css = exportCss(system);
  assert.equal(exportTailwind(system), css.replace(':root {', '@theme {'));
  const { $description, color } = JSON.parse(exportTokens(system, 'Blue · Faithful'));
  assert.equal($description, 'Blue · Faithful');
  assert.equal(color.$type, 'color');
  const fromCss = [...css.matchAll(/--color-([a-z0-9-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]);
  const tokens = Object.entries(color).filter(([name]) => name !== '$type');
  assert.deepEqual(tokens.map(([name, { $value }]) => [name, $value.hex]), fromCss);
  for (const [, { $value }] of tokens) {
    assert.equal($value.colorSpace, 'srgb');
    const [r, g, b] = $value.components;
    assert.equal(formatHex({ r, g, b }), $value.hex);
  }
});

test('random colors are neither too pale, too dark nor too gray', () => {
  for (const a of [0, 0.5, 1]) for (const b of [0, 1]) for (let h = 0; h < 1; h += 0.05) {
    const values = [a, b, h], { l, c } = rgbToOklch(randomColor(() => values.shift()));
    assert.ok(l > 0.44 && l < 0.71 && c > 0.06, `${l} ${c}`);
  }
});
