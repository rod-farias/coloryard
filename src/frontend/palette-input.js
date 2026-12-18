// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors to start from: one swatch for each, a place to add one, and a text field
// with all the codes.
import { formatHex, parseHex } from './engine/color.js';
import { formatPalette, MAX_COLORS, parsePalette } from './engine/palette.js';

const TYPING_PAUSE_MS = 150;
const $ = (id) => document.getElementById(id);

// `onChange` receives the new colors. Returns { draw }.
export function createPaletteInput(onChange) {
  let colors = [], t = null;
  let message = null; // key of a text in `ui`, or null for the hint
  let typing = false;

  // Always the same elements: replacing one would close its color dialog.
  const swatches = Array.from({ length: MAX_COLORS }, (_, index) => {
    const box = document.createElement('div');
    box.className = 'swatch';
    box.innerHTML = '<input type="color"><button type="button">×</button>';
    const [picker, remove] = box.children;
    let waiting = false; // while the pointer drags, compute at most once per frame
    picker.addEventListener('input', () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(() => { waiting = false; change(colors.toSpliced(index, 1, parseHex(picker.value))); });
    });
    remove.addEventListener('click', () => {
      change(colors.toSpliced(index, 1));
      swatches[Math.min(index, colors.length - 1)].picker.focus(); // the button may be gone
    });
    return { box, picker, remove };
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
      swatches.forEach(({ box, picker, remove }, index) => {
        const isColor = index < colors.length, numbered = (key) => t.ui[key].replace('{n}', index + 1);
        box.hidden = index > colors.length;
        box.classList.toggle('add', !isColor);
        picker.value = isColor ? formatHex(colors[index]) : '#808080';
        picker.ariaLabel = picker.title = isColor ? numbered('picker') : t.ui.add;
        remove.ariaLabel = remove.title = numbered('remove');
      });
      $('palette').classList.toggle('single', colors.length === 1);
      // An invalid text stays, to be corrected.
      if (!typing && !message) $('code').value = formatPalette(colors);
      showMessage();
    },
  };
}
