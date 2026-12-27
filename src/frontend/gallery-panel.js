// SPDX-License-Identifier: GPL-3.0-or-later
//
// The palettes of engine/gallery.js, one kind at a time, to start from one of them.
import { $, button, element } from './dom.js';
import { GALLERY } from './engine/gallery.js';
import { formatPalette, parsePalette } from './engine/palette.js';

// `onChange` receives the colors of the palette chosen, and `onEdit` the same ones, to
// change them one by one. Returns { draw }.
export function createGalleryPanel(onChange, onEdit) {
  let kind = Object.keys(GALLERY)[0];
  let colors = [], t = null;

  const kinds = Object.keys(GALLERY).map((name) => button('', () => { kind = name; drawAll(); }, { value: name }));
  $('gallery-kinds').append(...kinds);
  $('gallery-edit').addEventListener('click', () => onEdit(colors));

  const strip = (palette) => element('span', { className: 'strip' }, ...palette.map((rgb) => {
    const color = element('i');
    color.style.background = formatPalette([rgb]);
    return color;
  }));

  // The buttons are made again only for another kind or language, or the one just
  // pressed would lose the focus.
  let drawn = null;
  function drawPalettes() {
    if (drawn?.kind === kind && drawn.t === t) return;
    drawn = { kind, t };
    $('gallery-palettes').replaceChildren(...Object.entries(GALLERY[kind]).map(([name, codes]) => {
      const palette = parsePalette(codes);
      const choice = button('', () => onChange(palette), { value: formatPalette(palette) });
      choice.append(strip(palette), element('span', { textContent: t.gallery.names[name] }));
      return element('li', {}, choice);
    }));
  }

  function drawAll() {
    for (const node of kinds) {
      node.textContent = t.gallery.kinds[node.value];
      node.ariaPressed = String(node.value === kind);
    }
    drawPalettes();
    const chosen = formatPalette(colors);
    for (const node of $('gallery-palettes').querySelectorAll('button')) node.ariaPressed = String(node.value === chosen);
    $('gallery-hint').hidden = colors.length > 0;
    $('gallery-edit').hidden = colors.length === 0;
  }

  return {
    draw(newColors, locale, isShown) {
      colors = newColors;
      t = locale;
      $('gallery-panel').hidden = !isShown;
      drawAll();
    },
  };
}
