// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adjustSystem, asBackground, isAdjusted, UNADJUSTED } from '../../src/frontend/engine/adjust.js';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { contrastRatio } from '../../src/frontend/engine/contrast.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { closestPair } from '../../src/frontend/engine/vision.js';

const palette = (text) => text.split(' ').map(parseHex);
const PROPOSALS = ['1f4e9e', 'f5b700', '2b2b2b 8a8a8a f2f2f2', '7f2c1d d9622b f2b84b fff6e6', '14121f 5b3fd6 19c2a0 e8e6f5']
  .flatMap((text) => buildProposals(palette(text)).map((proposal) => [`${text} ${proposal.id}`, proposal]));
const blue = PROPOSALS[0][1];
const adjust = (proposal, changes) => adjustSystem(proposal, { ...UNADJUSTED, ...changes });
const hexes = ({ roles, charts }) => [...Object.values(roles), ...charts].map(formatHex);

test('without adjustments, the proposal stays as it is', () => {
  assert.equal(isAdjusted(UNADJUSTED), false);
  for (const [, proposal] of PROPOSALS) assert.equal(adjust(proposal, {}), proposal.system);
});

test('choosing the color that a proposal already has changes nothing visible', () => {
  for (const [name, proposal] of PROPOSALS) {
    const same = adjust(proposal, { accent: proposal.system.roles.accent });
    for (const role of ['primary', 'accent', 'background', 'success', 'primaryFill', 'accentSoft']) {
      assert.equal(formatHex(same.roles[role]), formatHex(proposal.system.roles[role]), `${name}: ${role}`);
    }
    assert.deepEqual(same.charts.map(formatHex), proposal.system.charts.map(formatHex), name);
  }
});

test('chosen colors are kept exactly, whatever the general controls say', () => {
  const chosen = { primary: parseHex('#8a1f5c'), accent: parseHex('#f2c14e'), background: parseHex('#fdf3e7') };
  for (const [name, proposal] of PROPOSALS) for (const general of [{}, { warmth: -1, vividness: 1 }]) {
    const { roles } = adjust(proposal, { ...chosen, ...general });
    for (const role of Object.keys(chosen)) assert.equal(formatHex(roles[role]), formatHex(chosen[role]), `${name}: ${role}`);
  }
});

test('changing one color leaves the other two alone', () => {
  for (const [name, proposal] of PROPOSALS) {
    const { roles } = adjust(proposal, { primary: parseHex('#8a1f5c') });
    for (const role of ['accent', 'background']) assert.equal(formatHex(roles[role]), formatHex(proposal.system.roles[role]), `${name}: ${role}`);
  }
});

test('adjusted systems stay readable, with distinct chart colors', () => {
  const pairs = [['text', 'background', 7], ['text', 'surface', 7], ['textMuted', 'background', 4.5], ['textMuted', 'surface', 4.5],
    ['link', 'background', 4.5], ['link', 'surface', 4.5], ['borderStrong', 'background', 3],
    ...['Primary', 'Accent', 'Success', 'Warning', 'Error'].flatMap((name) => ['Fill', 'Soft'].map((area) => [`on${name}${area}`, name.toLowerCase() + area, 4.5]))];
  const colors = ['#000000', '#ffffff', '#ffff00', '#0000ff', '#808080'].map(parseHex);
  const changes = [
    ...[-1, 0, 1].flatMap((warmth) => [-1, 0, 1].map((vividness) => ({ warmth, vividness }))),
    ...colors.flatMap((rgb) => [{ primary: rgb }, { accent: rgb }, { background: rgb }, { primary: rgb, accent: rgb, background: rgb }]),
  ];
  for (const [name, proposal] of PROPOSALS) for (const change of changes) {
    const { roles, charts } = adjust(proposal, change), where = `${name} ${JSON.stringify(change)}`;
    for (const [front, back, minimum] of pairs) {
      const ratio = contrastRatio(roles[front], roles[back]);
      assert.ok(ratio >= minimum, `${where}: ${front} on ${back} is ${ratio}`);
    }
    assert.ok(closestPair(charts).distinct, where);
  }
});

test('warmth turns colors towards orange or blue, and tints grays and the page', () => {
  const away = (h, pole) => Math.abs(((h - pole + 540) % 360) - 180);
  const hue = (rgb) => rgbToOklch(rgb).h;
  for (const text of ['#1f4e9e', '#2e8b57', '#a02c8a', '#d7263d']) {
    const proposal = buildProposals([parseHex(text)])[0], before = hue(proposal.system.roles.primary);
    assert.ok(away(hue(adjust(proposal, { warmth: 1 }).roles.primary), 60) < away(before, 60) - 10, text);
    assert.ok(away(hue(adjust(proposal, { warmth: -1 }).roles.primary), 240) < away(before, 240) - 10, text);
  }
  for (const [warmth, pole] of [[1, 60], [-1, 240]]) for (const role of ['background', 'border']) {
    assert.ok(away(hue(adjust(blue, { warmth }).roles[role]), pole) < 45, `${role} ${warmth}`);
  }
});

test('vividness goes from almost gray to stronger, and grays get no color', () => {
  const chroma = (vividness) => rgbToOklch(adjust(blue, { vividness }).roles.primary).c;
  assert.ok(chroma(-1) < 0.02 && chroma(-0.5) < chroma(0) && chroma(0) < chroma(1));
  const gray = buildProposals(palette('808080'))[0];
  assert.ok(rgbToOklch(adjust(gray, { vividness: 1 }).roles.primary).c < 0.001);
});

test('every step of a general control changes something', () => {
  for (const control of ['warmth', 'vividness']) for (const value of [-0.05, 0.05]) {
    assert.notDeepEqual(hexes(adjust(blue, { [control]: value })), hexes(blue.system));
  }
});

test('dark backgrounds become the closest light one', () => {
  const light = parseHex('#fff6e6');
  assert.equal(asBackground(light), light);
  const { l, h } = rgbToOklch(asBackground(parseHex('#1f4e9e')));
  assert.ok(l >= 0.9 && l < 0.91 && Math.abs(h - rgbToOklch(parseHex('#1f4e9e')).h) < 3, `${l} ${h}`);
});

test('the other colors of a file move with the warmth, as the palette does', () => {
  const found = { error: parseHex('#9b2226'), series: [parseHex('#6a4c93')] };
  const [faithful] = buildProposals([parseHex('#1982c4')], {}, found);
  const same = adjustSystem(faithful, { ...UNADJUSTED, primary: parseHex('#1982c4') });
  assert.equal(formatHex(same.roles.error), '#9b2226');
  const warmer = adjustSystem(faithful, { ...UNADJUSTED, warmth: 0.6 });
  assert.notEqual(formatHex(warmer.roles.error), '#9b2226');
  assert.ok(rgbToOklch(warmer.roles.error).c > 0.1, 'still a red');
});
