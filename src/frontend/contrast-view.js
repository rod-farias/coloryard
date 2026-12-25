// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the Color tab: whether a text can be read on a background.
import { createColorPair } from './color-pair.js';
import { $, button, element } from './dom.js';
import { formatHex, parseHex } from './engine/color.js';
import { CONTRAST, contrastLevels, contrastRatio, ensureContrast, formatRatio } from './engine/contrast.js';
import { DEFICIENCIES, simulate } from './engine/vision.js';
import { getLanguage } from './language.js';

const ROLES = ['text', 'background'];
const other = (role) => ROLES.find((name) => name !== role);
const number = (ratio) => Number(formatRatio(ratio)).toLocaleString(getLanguage());

// `open` and `pickFromScreen` as in color-pair.js. Returns { enter, draw }, also
// as there; draw() gets null instead of a color while the view is not open.
export function createContrastView({ open, pickFromScreen }) {
  const pair = { text: parseHex('#1f4e9e'), background: parseHex('#ffffff') };
  let t = null;
  const { set, swap, enter, link, draw: drawPair } = createColorPair($('contrast-colors'), pair, { open, pickFromScreen, onChange: drawAll });

  const simulations = DEFICIENCIES.map((id) => {
    const name = element('span'), box = element('div'), ratio = element('span', { className: 'note' });
    $('contrast-vision').append(element('li', {}, box, name, ratio));
    return { id, name, box, ratio };
  });

  // The next level that is not reached, and the closest colors that reach it.
  function drawFixes(ratio) {
    const [level, minimum] = ratio < CONTRAST.text ? ['AA', CONTRAST.text] : ['AAA', CONTRAST.enhancedText];
    const fixes = ratio >= CONTRAST.enhancedText ? [] : ROLES.map((role) => [role, ensureContrast(pair[role], pair[other(role)], minimum)]).filter(([, rgb]) => rgb);
    $('contrast-fix-hint').textContent = ratio >= CONTRAST.enhancedText ? t.ui.contrastBest
      : fixes.length ? t.ui.contrastFix.replace('{what}', level) : t.ui.contrastNoFix.replace('{what}', level);
    $('contrast-fixes').replaceChildren(...fixes.map(([role, rgb]) => {
      const node = button('', () => { set(role, rgb); swap.focus(); }), swatch = element('i');
      swatch.style.background = formatHex(rgb);
      node.append(swatch, `${t.ui[role === 'text' ? 'contrastFixText' : 'contrastFixBackground']} ${formatHex(rgb)}`);
      return node;
    }));
  }

  function drawAll() {
    drawPair(t, { text: t.ui.contrastText, background: t.ui.contrastBackground, swap: t.ui.contrastSwap });
    const { ratio, text, largeText, graphics } = contrastLevels(pair.text, pair.background);
    $('contrast-ratio').textContent = `${number(ratio)} : 1`;
    Object.assign($('contrast-example').style, { color: formatHex(pair.text), background: formatHex(pair.background) });
    const results = [['contrastNormal', text], ['contrastLarge', largeText], ['contrastGraphics', graphics ? 'AA' : null]];
    $('contrast-levels').replaceChildren(...results.map(([key, level]) => element('li', { className: level ? 'passes' : 'fails' },
      element('span', { textContent: t.ui[key] }), element('b', { textContent: level ? `✓ ${level}` : `✕ ${t.ui.contrastFails}` }))));
    drawFixes(ratio);
    for (const { id, name, box, ratio: note } of simulations) {
      const [front, back] = ROLES.map((role) => simulate(pair[role], id));
      name.textContent = t.vision[id];
      box.textContent = t.sample.headline;
      Object.assign(box.style, { color: formatHex(front), background: formatHex(back) });
      note.textContent = `${number(contrastRatio(front, back))} : 1`;
    }
  }

  return {
    enter,
    draw(rgb, locale) {
      t = locale;
      if (rgb) link(rgb);
      $('contrast-headline').textContent = t.sample.headline;
      $('contrast-lead').textContent = t.sample.lead;
      $('contrast-button').textContent = t.sample.subscribe;
      drawAll();
    },
  };
}
