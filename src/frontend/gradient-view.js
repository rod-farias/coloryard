// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the Color tab: a gradient between two colors, its steps and its CSS.
import { createColorPair } from './color-pair.js';
import { $, button, element } from './dom.js';
import { formatHex, parseHex } from './engine/color.js';
import { DIRECTIONS, gradientCss, gradientSteps, MIXES, mixesAlike, suggestEnd } from './engine/gradient.js';

const ARROWS = { right: '→', down: '↓', diagonal: '↘', center: '◎' };
// Enough colors for the gradient to look right even where CSS cannot mix this way.
const SMOOTH = 33;

// `open` and `pickFromScreen` as in color-pair.js, `copy(text)` copies and tells it, and
// `savePptx(gradient)` saves a presentation; see exportGradientPptx in engine/pptx.js.
// Returns { enter, draw }, as in contrast-view.js, and put(from, to), which changes both
// colors and returns the one for the picker.
export function createGradientView({ open, pickFromScreen, copy, savePptx }) {
  const colors = { from: parseHex('#1f4e9e'), to: parseHex('#ffffff') };
  let entered = false;
  let direction = 'right', mix = 'soft', t = null;
  const pair = createColorPair($('gradient-colors'), colors, { open, pickFromScreen, onChange: drawAll });
  const count = $('gradient-count');
  const steps = () => gradientSteps(colors.from, colors.to, Number(count.value), mix).map(formatHex);
  const css = () => gradientCss([colors.from, colors.to], direction, mix);

  const directions = Object.keys(DIRECTIONS).map((id) => {
    const node = button(ARROWS[id], () => { direction = id; drawAll(); });
    return { id, node };
  });
  $('gradient-directions').append(...directions.map(({ node }) => node));
  // Each one shows how these two colors look with it.
  const mixes = Object.keys(MIXES).map((id) => {
    const strip = element('i'), name = element('span'), node = button('', () => { mix = id; drawAll(); });
    node.append(strip, name);
    return { id, strip, name, node };
  });
  $('gradient-mixes').append(...mixes.map(({ node }) => node));

  // Always the same elements, or they would lose the keyboard focus each time.
  const samples = Array.from({ length: Number(count.max) }, () => {
    const swatch = element('i'), code = element('code'), node = button('', () => copy(code.textContent), { className: 'sample' });
    node.append(swatch, code);
    return { node, swatch, code };
  });
  $('gradient-steps').append(...samples.map(({ node }) => node));
  count.addEventListener('input', drawAll);
  $('gradient-copy-steps').addEventListener('click', () => copy(steps().join(', ')));
  $('gradient-copy-css').addEventListener('click', () => copy(css()));

  $('gradient-pptx').addEventListener('click', () => savePptx({ ...colors, mix, direction, count: Number(count.value) }));

  function drawAll() {
    const { from, to } = colors, smooth = (id) => gradientSteps(from, to, SMOOTH, id);
    pair.draw(t, { from: t.ui.gradientFrom, to: t.ui.gradientTo, swap: t.ui.gradientSwap });
    $('gradient-show').style.background = gradientCss(smooth(mix), direction);
    for (const { id, node } of directions) {
      node.ariaPressed = String(id === direction);
      node.ariaLabel = node.title = t.gradient.directions[id];
    }
    for (const { id, strip, name, node } of mixes) {
      strip.style.background = gradientCss(smooth(id), 'right');
      name.textContent = name.dataset.bold = t.gradient.mixes[id].name;
      node.ariaPressed = String(id === mix);
    }
    $('gradient-about').textContent = mixesAlike(from, to) ? t.ui.gradientAlike : t.gradient.mixes[mix].about;
    $('gradient-number').textContent = count.value;
    const hexes = steps();
    samples.forEach(({ node, swatch, code }, i) => {
      node.hidden = i >= hexes.length;
      if (node.hidden) return;
      swatch.style.background = code.textContent = hexes[i];
      node.ariaLabel = node.title = t.ui.copyCode.replace('{what}', hexes[i]);
    });
    $('gradient-css').textContent = css();
    $('gradient-pptx').ariaLabel = $('gradient-pptx').title = t.ui.gradientPptx;
  }

  return {
    enter(rgb) {
      const color = pair.enter(rgb);
      if (!entered) colors.to = suggestEnd(color);
      entered = true;
      return color;
    },
    put(from, to) {
      Object.assign(colors, { from, to });
      pair.reset();
      entered = true;
      return from;
    },
    draw(rgb, locale) {
      t = locale;
      if (rgb) pair.link(rgb);
      drawAll();
    },
  };
}
