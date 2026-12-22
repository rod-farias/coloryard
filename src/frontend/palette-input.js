// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors to start from: one swatch for each, a place to add one, and a text field
// with all the codes.
import { colorButton } from './color-popover.js';
import { $, button, element } from './dom.js';
import { formatPalette, MAX_COLORS, parsePalette } from './engine/palette.js';

const TYPING_PAUSE_MS = 150;

// `onChange` receives the new colors, and `popover` is that of color-popover.js.
// Returns { draw }.
export function createPaletteInput(onChange, popover) {
  let colors = [], t = null;
  let message = null; // key of a text in `ui`, or null for the hint
  let typing = false;

  // Always the same elements: the panel to change a color is tied to one.
  const swatches = Array.from({ length: MAX_COLORS }, (_, index) => {
    const swatch = colorButton(), picker = swatch.node, remove = button('×', null, { className: 'remove' });
    const box = element('div', { className: 'swatch' }, picker, remove);
    picker.addEventListener('click', () => popover.toggle({
      anchor: picker,
      label: picker.ariaLabel,
      what: () => (index < colors.length ? t.ui.picker.replace('{n}', index + 1) : t.ui.newColor),
      color: () => colors[index] ?? colors.at(-1), // a new one starts from the last
      onInput: (rgb) => change(colors.toSpliced(index, 1, rgb)),
      begin() {
        const before = colors;
        return () => change(before); // a new one goes away again
      },
    }));
    remove.addEventListener('click', () => {
      change(colors.toSpliced(index, 1));
      swatches[Math.min(index, colors.length - 1)].picker.focus(); // the button may be gone
    });
    return { box, swatch, picker, remove };
  });
  $('palette').append(...swatches.map(({ box }) => box));

  function change(newColors) {
    message = null;
    onChange(newColors);
  }

  function showMessage() {
    $('palette-message').textContent = t.ui[message ?? 'paletteHint'];
    $('palette-message').classList.toggle('error', message !== null);
    $('code').ariaInvalid = String(message !== null);
  }

  // While typing, accept what is already valid and stay quiet about the rest. It waits
  // for a short pause, because computing at every key would slow the typing down.
  let pause;
  $('code').addEventListener('input', () => {
    clearTimeout(pause);
    pause = setTimeout(() => {
      const typed = parsePalette($('code').value);
      message = null;
      typing = true; // leave the text as the person is writing it
      if (typed && typed.length <= MAX_COLORS) onChange(typed); else showMessage();
      typing = false;
    }, TYPING_PAUSE_MS);
  });
  const finishTyping = () => {
    clearTimeout(pause);
    const typed = parsePalette($('code').value);
    message = !typed ? 'invalid' : typed.length > MAX_COLORS ? 'tooMany' : null;
    if (message) showMessage(); else onChange(typed);
  };
  $('code').addEventListener('change', finishTyping);
  $('color-form').addEventListener('submit', (event) => { event.preventDefault(); finishTyping(); });

  return {
    draw(newColors, locale) {
      if (newColors !== colors) message = null;
      colors = newColors;
      t = locale;
      swatches.forEach(({ box, swatch, picker, remove }, index) => {
        const isColor = index < colors.length, numbered = (key) => t.ui[key].replace('{n}', index + 1);
        box.hidden = index > colors.length;
        box.classList.toggle('add', !isColor);
        swatch.set(colors[index]);
        picker.ariaLabel = picker.title = isColor ? numbered('picker') : t.ui.add;
        remove.ariaLabel = remove.title = numbered('removeColor');
      });
      $('palette').classList.toggle('single', colors.length === 1);
      // An invalid text stays, to be corrected.
      if (!typing && !message) $('code').value = formatPalette(colors);
      showMessage();
      popover.refresh();
    },
  };
}
