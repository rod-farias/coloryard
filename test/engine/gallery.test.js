// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GALLERY, suggestionOf } from '../../src/frontend/engine/gallery.js';
import { formatPalette, parsePalette } from '../../src/frontend/engine/palette.js';
import { buildProposals, PROPOSAL_COUNT } from '../../src/frontend/engine/proposals.js';
import { chooseParts } from '../../src/frontend/engine/system.js';
import { colorDistance, comparePair } from '../../src/frontend/engine/vision.js';
import en from '../../src/frontend/locales/en.js';
import es from '../../src/frontend/locales/es.js';

const palettes = Object.values(GALLERY).flatMap((kind) => Object.entries(kind)).map(([name, codes]) => ({ name, codes, colors: parsePalette(codes) }));

test('every kind has six palettes of five displayable colors', () => {
  for (const [kind, all] of Object.entries(GALLERY)) assert.equal(Object.keys(all).length, 6, kind);
  for (const { name, codes, colors } of palettes) {
    assert.equal(colors?.length, 5, name);
    assert.equal(formatPalette(colors), codes, name);
  }
});

test('the engine finds the parts in the order of the gallery', () => {
  for (const { name, colors } of palettes) assert.deepEqual(chooseParts(colors), { primary: 0, accent: 1, light: 3, dark: 4 }, name);
});

test('main color and accent can be told apart, also by color-blind people', () => {
  for (const { name, colors } of palettes) assert.ok(comparePair(colors[0], colors[1]).margin >= 1, name);
});

test('every palette gives all the proposals', () => {
  for (const { name, colors } of palettes) assert.equal(buildProposals(colors).length, PROPOSAL_COUNT, name);
});

test('a palette is recognized by its colors, until one changes', () => {
  for (const { name, colors } of palettes) assert.equal(suggestionOf(colors), name);
  assert.equal(suggestionOf(palettes[0].colors.slice(1)), undefined);
  assert.equal(suggestionOf([]), undefined);
});

test('no two palettes are nearly the same', () => {
  palettes.forEach((a, i) => palettes.slice(i + 1).forEach((b) => {
    const apart = [0, 1, 2].reduce((sum, n) => sum + colorDistance(a.colors[n], b.colors[n]), 0) / 3;
    assert.ok(apart >= 0.05, `${a.name} and ${b.name}: ${apart}`);
  }));
});

test('every kind and palette has a name of its own in both languages', () => {
  for (const { gallery } of [en, es]) {
    assert.deepEqual(Object.keys(gallery.kinds), Object.keys(GALLERY));
    assert.deepEqual(Object.keys(gallery.names), palettes.map(({ name }) => name));
    assert.equal(new Set(Object.values(gallery.names)).size, palettes.length);
  }
});
