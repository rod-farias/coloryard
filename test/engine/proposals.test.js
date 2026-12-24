// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { contrastRatio } from '../../src/frontend/engine/contrast.js';
import { buildProposals, MIN_DIFFERENCE, systemDifference } from '../../src/frontend/engine/proposals.js';
import { chooseParts } from '../../src/frontend/engine/system.js';
import { closestPair } from '../../src/frontend/engine/vision.js';
import en from '../../src/frontend/locales/en.js';

const palette = (text) => text.split(' ').map(parseHex);
const PALETTES = ['1b2a41 3d6b8e c9d3dc f4f6f8', '7f2c1d d9622b f2b84b fff6e6', 'b8e0d2 eac4d5 95b8d1 fdfaf5',
  '14121f 5b3fd6 19c2a0 e8e6f5', '1f4e9e', 'f5b700', 'd7263d', '2e8b57', '2b2b2b 8a8a8a f2f2f2', '000000', 'ffffff',
  '808080', 'ffff00', '0000ff', 'ff0000 00ff00 0000ff ffff00 ff00ff'];
let seed = 11;
const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8;
for (let i = 0; i < 15; i++) {
  PALETTES.push(Array.from({ length: 1 + i % 5 }, () => next().toString(16).padStart(6, '0')).join(' '));
}
const RESULTS = PALETTES.map((text) => [text, buildProposals(palette(text))]);
const ids = (text) => RESULTS.find(([name]) => name === text)[1].map(({ id }) => id);
const roles = (text, id) => RESULTS.find(([name]) => name === text)[1].find((p) => p.id === id).system.roles;

test('always gives six proposals that look different, the faithful one first', () => {
  for (const [text, proposals] of RESULTS) {
    assert.equal(proposals.length, 6, text);
    assert.equal(proposals[0].id, 'faithful');
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      assert.ok(systemDifference(proposals[i].system, proposals[j].system) >= MIN_DIFFERENCE, `${text}: ${i} ${j}`);
    }
  }
});

test('every proposal stays readable, with distinct chart colors', () => {
  const pairs = [['text', 'background', 7], ['textMuted', 'background', 4.5], ['link', 'background', 4.5],
    ['onPrimaryFill', 'primaryFill', 4.5], ['onAccentFill', 'accentFill', 4.5], ['onWarningSoft', 'warningSoft', 4.5]];
  for (const [text, proposals] of RESULTS) for (const { id, system } of proposals) {
    for (const [front, back, minimum] of pairs) {
      assert.ok(contrastRatio(system.roles[front], system.roles[back]) >= minimum, `${text} ${id}: ${front} on ${back}`);
    }
    assert.ok(closestPair(system.charts).distinct, `${text} ${id}`);
  }
});

test('offers the planned proposals for common palettes', () => {
  assert.deepEqual(ids('1f4e9e'), ['faithful', 'sober', 'vivid', 'calm', 'contrasting', 'warm']);
  assert.deepEqual(ids('7f2c1d d9622b f2b84b fff6e6'), ['faithful', 'sober', 'vivid', 'calm', 'contrasting', 'cool']);
});

test('only sober and vivid change the main color', () => {
  for (const id of ['faithful', 'calm', 'contrasting', 'warm']) assert.equal(formatHex(roles('1f4e9e', id).primary), '#1f4e9e', id);
  const chroma = (id) => rgbToOklch(roles('1f4e9e', id).primary).c;
  assert.ok(chroma('sober') < chroma('faithful') && chroma('faithful') < chroma('vivid'));
});

test('yellow accents are light, not olive', () => {
  assert.ok(rgbToOklch(roles('1f4e9e', 'contrasting').accent).l > 0.78);
  assert.ok(rgbToOklch(roles('f5b700', 'vivid').primary).l > 0.78);
});

test('every proposal has its text', () => {
  for (const [, proposals] of RESULTS) for (const { id } of proposals) assert.ok(en.proposals[id]?.name);
});

test('only the faithful proposal takes the other colors of a file', () => {
  const found = { error: parseHex('#9b2226'), series: palette('6a4c93') };
  const [faithful, ...others] = buildProposals(palette('1982c4 8ac926'), {}, found);
  assert.equal(faithful.id, 'faithful');
  assert.equal(formatHex(faithful.system.roles.error), '#9b2226');
  assert.ok(faithful.system.charts.map(formatHex).includes('#6a4c93'));
  for (const other of others) assert.equal(other.options.found, undefined, other.id);
});

// As From a file does: the first color is the one that the site uses most.
const leading = (text) => buildProposals(palette(text), { parts: chooseParts(palette(text), 0) });

test('the first color can lead every proposal, instead of the one that stands out most', () => {
  const site = '0b6e4f f2a541 7b2cbf fbf8f1 1d2a33';
  const primary = (proposals) => proposals.map(({ system }) => formatHex(system.roles.primary));
  assert.equal(primary(buildProposals(palette(site)))[0], '#7b2cbf');
  const hue = rgbToOklch(parseHex('#0b6e4f')).h;
  for (const { id, system } of leading(site)) {
    assert.ok(Math.abs(rgbToOklch(system.roles.primary).h - hue) < 6, `${id} ${formatHex(system.roles.primary)}`);
  }
  assert.equal(primary(leading(site))[0], '#0b6e4f');
});

test('with a leading color there are also six proposals that look different', () => {
  for (const [text] of RESULTS) {
    const proposals = leading(text);
    assert.equal(proposals.length, 6, text);
    proposals.forEach((a, i) => proposals.slice(i + 1).forEach((b) => assert.ok(systemDifference(a.system, b.system) >= MIN_DIFFERENCE, `${text}: ${a.id} ${b.id}`)));
  }
});
