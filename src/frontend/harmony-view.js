// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the Color tab: the colors that combine with the chosen one, and its tones.
import { $, button, element } from './dom.js';
import { formatHex } from './engine/color.js';
import { HARMONIES, harmony } from './engine/harmonies.js';
import { buildScale, STEPS } from './engine/scale.js';

// A color that opens with a click. Always the same elements, or they would lose the
// keyboard focus each time.
function sample(open) {
  let rgb = null;
  const swatch = element('i'), code = element('code');
  const node = button('', () => open(rgb), { className: 'sample' });
  node.append(swatch, code);
  return {
    node,
    set(color, current = false) {
      rgb = color;
      swatch.style.background = code.textContent = formatHex(rgb);
      node.classList.toggle('current', current);
    },
  };
}

// `open(rgb)` chooses a color, and `create(colors)` starts a palette. Returns { draw }.
export function createHarmonyView({ open, create }) {
  let shown = {};
  const groups = Object.entries(HARMONIES).map(([id, turns]) => {
    const name = element('h3'), about = element('p'), use = button('', () => create(shown[id]));
    const samples = [0, ...turns].map(() => sample(open));
    $('harmonies').append(element('li', {}, name, about, element('div', { className: 'samples' }, ...samples.map(({ node }) => node)), use));
    return { id, name, about, use, samples };
  });
  const tones = STEPS.map(() => sample(open));
  $('tones').append(...tones.map(({ node }) => node));

  let now = null; // what is on show: { rgb, t }
  $('harmony-vivid').addEventListener('change', () => view.draw(now.rgb, now.t));

  const view = {
    draw(rgb, t) {
      now = { rgb, t };
      const vivid = $('harmony-vivid').checked;
      shown = Object.fromEntries(groups.map(({ id }) => [id, harmony(rgb, id, { vivid })]));
      const gray = Object.values(shown).includes(null);
      $('harmonies').hidden = gray;
      $('harmonies-gray').hidden = !gray;
      if (!gray) for (const { id, name, about, use, samples } of groups) {
        name.textContent = t.harmonies[id].name;
        about.textContent = t.harmonies[id].about;
        use.textContent = t.ui.harmonyCreate;
        use.ariaLabel = `${t.ui.harmonyCreate}: ${t.harmonies[id].name}`;
        samples.forEach(({ set }, i) => set(shown[id][i], i === 0));
      }
      const { base, steps } = buildScale(rgb);
      steps.forEach(({ step, rgb: tone }, i) => tones[i].set(tone, step === base));
    },
  };
  return view;
}
