// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the Color tab: two colors side by side, for Contrast and Gradient. While the view is
// open, one of the two is the color of the picker, and either can be. Each view keeps its
// own two colors.
import { button, element } from './dom.js';
import { readCode } from './engine/codes.js';
import { formatHex } from './engine/color.js';
import { drawEyedropper } from './icons.js';

// `colors` is { [role]: rgb } with two roles, and changes here; the first one starts in the
// picker. `open(rgb)` changes the color of the picker, which must draw this view too,
// `pickFromScreen(use)` passes one taken with the eyedropper, and `onChange()` draws the
// view when the picker does not change. Returns { set, swap, enter, reset, link, draw }.
export function createColorPair(place, colors, { open, pickFromScreen, onChange }) {
  const roles = Object.keys(colors);
  const other = (role) => roles.find((name) => name !== role);
  let [linked] = roles; // the one that is in the picker

  function set(role, rgb) {
    if (role === linked) return open(rgb);
    colors[role] = rgb;
    onChange();
  }

  function link(role) {
    if (role === linked) return;
    linked = role;
    open(colors[role]);
  }

  const fields = roles.map((role) => {
    const name = element('b'), swatch = button('', () => link(role), { className: 'pair-swatch' });
    const code = element('input', { type: 'text', spellcheck: false, autocomplete: 'off' });
    const eyedropper = button('', () => pickFromScreen((rgb) => set(role, rgb)), { className: 'eyedropper' });
    const note = element('span', { className: 'note' });
    drawEyedropper(eyedropper);
    code.addEventListener('change', () => {
      const found = readCode(code.value);
      if (found) return set(role, found.rgb);
      code.ariaInvalid = 'true';
    });
    const box = element('div', { className: 'pair-field' }, name, note, swatch, code, eyedropper);
    return { role, box, name, swatch, code, eyedropper, note };
  });
  const swap = button('⇄', () => {
    const [a, b] = roles;
    [colors[a], colors[b]] = [colors[b], colors[a]];
    linked = other(linked); // the picker keeps its color
    onChange();
  });
  place.append(fields[0].box, swap, fields[1].box);

  return {
    set,
    swap,
    // The view opens: returns the color for the picker. `rgb` is a color chosen elsewhere,
    // which goes in the first place unless it is already the chosen one, or null.
    enter(rgb) {
      if (rgb && formatHex(rgb) !== formatHex(colors[linked])) {
        [linked] = roles;
        colors[linked] = rgb;
      }
      return colors[linked];
    },
    // The first color goes to the picker.
    reset() { [linked] = roles; },
    // The picker changed.
    link(rgb) { colors[linked] = rgb; },
    // `labels` is { [role]: text, swap }.
    draw(t, labels) {
      for (const { role, name, swatch, code, eyedropper, note } of fields) {
        const label = labels[role];
        name.textContent = code.ariaLabel = label;
        swatch.style.background = code.value = formatHex(colors[role]);
        code.ariaInvalid = 'false';
        swatch.ariaPressed = String(role === linked);
        swatch.ariaLabel = swatch.title = `${label}: ${t.ui.pairLink}`;
        eyedropper.ariaLabel = eyedropper.title = `${label}: ${t.ui.toolEyedropper}`;
        note.textContent = role === linked ? t.ui.pairLinked : '';
      }
      swap.ariaLabel = swap.title = labels.swap;
    },
  };
}
