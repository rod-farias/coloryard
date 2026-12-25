// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors read from a file, a style sheet or an Office document: the few chosen for the palette,
// numbered as in the image panel, and every color found, to change one of them.
import { $, button, element } from './dom.js';
import { formatHex, rgbToOklch } from './engine/color.js';
import { MAX_COLORS } from './engine/palette.js';

const SHOWN_NAMES = 3; // variables or theme colors named in the tooltip of a color
const LIGHT = 0.7; // lightness of a color from which its number is written in black

// `onChange` receives the new colors. Returns { open, draw, hasSource, found }.
export function createSourcePanel(onChange) {
  // { name, found: [{ rgb, names }], chosen: [rgb], notice: key in t.source or null, isOffice }
  let source = null;
  let colors = [], t = null;
  let chosen = 0; // index of the color to change; after the last one, to add another
  let message = null;
  let shown = false;

  const chips = Array.from({ length: MAX_COLORS }, (_, index) => {
    const swatch = element('i'), number = element('span');
    const chip = button('', () => { chosen = index; message = null; drawAll(); });
    chip.append(number, swatch);
    return { chip, swatch, number };
  });
  $('source-colors').append(...chips.map(({ chip }) => chip));

  function pick(rgb) {
    const repeated = colors.findIndex((color) => formatHex(color) === formatHex(rgb));
    message = null;
    if (repeated >= 0 && repeated !== chosen) {
      message = t.ui.imageRepeated.replace('{n}', repeated + 1);
      return drawAll();
    }
    onChange(colors.toSpliced(chosen, 1, rgb));
  }

  $('source-again').addEventListener('click', () => {
    if ($('source-again').ariaDisabled === 'true') return;
    message = null;
    onChange(source.chosen);
  });

  const sameColors = (some, others) => some.map(formatHex).join() === others.map(formatHex).join();

  // 'accent2 lighter', a color of an Office theme, as the person knows it.
  function themeName(name) {
    const [slot, shade] = name.split(' '), [, number] = /^accent(\d)$/.exec(slot) ?? [];
    const base = number ? t.source.accent.replace('{n}', number) : t.source[slot];
    return shade ? t.source[shade].replace('{color}', base) : base;
  }

  function drawFound() {
    const numbers = new Map(colors.map((rgb, index) => [formatHex(rgb), index + 1]));
    $('source-found').replaceChildren(...source.found.map(({ rgb, names }) => {
      const hex = formatHex(rgb), number = numbers.get(hex);
      const label = [hex, ...names.slice(0, SHOWN_NAMES).map((name) => (source.isOffice ? themeName(name) : name))].join(' · ') + (names.length > SHOWN_NAMES ? ' …' : '');
      const color = button(number ? String(number) : '', () => pick(rgb), { title: label, ariaLabel: label });
      color.style.background = hex;
      color.classList.toggle('used', number !== undefined);
      color.classList.toggle('light', rgbToOklch(rgb).l >= LIGHT);
      return color;
    }));
  }

  function drawAll() {
    $('source-panel').hidden = !source || !shown;
    if (!source) return;
    chosen = Math.min(chosen, colors.length, MAX_COLORS - 1);
    chips.forEach(({ chip, swatch, number }, index) => {
      const isColor = index < colors.length;
      chip.hidden = index > colors.length;
      chip.classList.toggle('add', !isColor);
      chip.ariaPressed = String(index === chosen);
      chip.ariaLabel = chip.title = isColor ? t.ui.picker.replace('{n}', index + 1) : t.ui.add;
      number.textContent = number.dataset.bold = isColor ? index + 1 : '+'; // see app.css
      swatch.style.background = isColor ? formatHex(colors[index]) : '';
    });
    $('source-name').textContent = source.name ?? t.ui.sourcePasted;
    $('source-count').textContent = t.ui[source.found.length === 1 ? 'sourceFoundOne' : 'sourceFound'].replace('{n}', source.found.length);
    $('source-notice').hidden = !source.notice;
    $('source-notice').textContent = source.notice ? t.source[source.notice] : '';
    drawFound();
    $('source-again').ariaDisabled = String(sameColors(colors, source.chosen));
    $('source-message').textContent = message
      ?? (chosen < colors.length ? t.ui.sourceChanges.replace('{n}', chosen + 1) : t.ui.sourceAdds);
  }

  return {
    hasSource: () => source !== null,
    found: () => source.found, // see readStylesheet
    // Shows what a file gave. The caller sets its colors next. name: null when pasted.
    open(newSource) {
      source = newSource;
      message = null;
      chosen = source.chosen.length; // to add one, if there is room
      $('source-found').scrollTop = 0;
    },
    draw(newColors, locale, isShown) {
      if (newColors !== colors || locale !== t) message = null;
      colors = newColors;
      t = locale;
      shown = isShown;
      drawAll();
    },
  };
}
