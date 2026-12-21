// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the Color tab: whether a text can be read on a background. One of the two is the
// color of the picker, and either can be.
import { $, button, element } from './dom.js';
import { readCode } from './engine/codes.js';
import { formatHex, parseHex } from './engine/color.js';
import { CONTRAST, contrastLevels, contrastRatio, ensureContrast, formatRatio } from './engine/contrast.js';
import { DEFICIENCIES, simulate } from './engine/vision.js';
import { drawEyedropper } from './icons.js';
import { getLanguage } from './language.js';

const ROLES = ['text', 'background'];
const other = (role) => ROLES.find((name) => name !== role);
const number = (ratio) => Number(formatRatio(ratio)).toLocaleString(getLanguage());

// `open(rgb)` changes the color of the picker, and `pickFromScreen(use)` passes one
// taken with the eyedropper. Returns { draw }.
export function createContrastView({ open, pickFromScreen }) {
  const pair = { text: parseHex('#1f4e9e'), background: parseHex('#ffffff') };
  let linked = 'text'; // the one that is in the picker
  let t = null;

  function set(role, rgb) {
    if (role === linked) return open(rgb); // which draws this too
    pair[role] = rgb;
    drawAll();
  }

  const fields = ROLES.map((role) => {
    const name = element('b'), swatch = button('', () => link(role), { className: 'contrast-swatch' });
    const code = element('input', { type: 'text', spellcheck: false, autocomplete: 'off' });
    const eyedropper = button('', () => pickFromScreen((rgb) => set(role, rgb)), { className: 'eyedropper' });
    const place = element('span', { className: 'note' });
    drawEyedropper(eyedropper);
    code.addEventListener('change', () => {
      const found = readCode(code.value);
      if (found) return set(role, found.rgb);
      code.ariaInvalid = 'true';
    });
    const box = element('div', { className: 'contrast-field' }, name, place, swatch, code, eyedropper);
    return { role, box, name, swatch, code, eyedropper, place };
  });
  const swap = button('⇄', () => {
    [pair.text, pair.background] = [pair.background, pair.text];
    linked = other(linked); // the picker keeps its color
    drawAll();
  });
  $('contrast-fields').append(fields[0].box, swap, fields[1].box);

  function link(role) {
    if (role === linked) return;
    linked = role;
    open(pair[role]);
    drawAll();
  }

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
    for (const { role, name, swatch, code, eyedropper, place } of fields) {
      const label = t.ui[role === 'text' ? 'contrastText' : 'contrastBackground'];
      name.textContent = code.ariaLabel = label;
      swatch.style.background = code.value = formatHex(pair[role]);
      code.ariaInvalid = 'false';
      swatch.ariaPressed = String(role === linked);
      swatch.ariaLabel = swatch.title = `${label}: ${t.ui.contrastLink}`;
      eyedropper.ariaLabel = eyedropper.title = `${label}: ${t.ui.toolEyedropper}`;
      place.textContent = role === linked ? t.ui.contrastLinked : '';
    }
    swap.ariaLabel = swap.title = t.ui.contrastSwap;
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
    draw(rgb, locale) {
      t = locale;
      pair[linked] = rgb;
      $('contrast-headline').textContent = t.sample.headline;
      $('contrast-lead').textContent = t.sample.lead;
      $('contrast-button').textContent = t.sample.subscribe;
      drawAll();
    },
  };
}
