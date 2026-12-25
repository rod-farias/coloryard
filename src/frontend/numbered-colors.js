// SPDX-License-Identifier: GPL-3.0-or-later
//
// The numbered colors of a palette that comes from an image or a file: a button for each
// one, to choose which to change, with another to remove it, and a place to add one.
import { button, element } from './dom.js';
import { formatHex } from './engine/color.js';
import { MAX_COLORS } from './engine/palette.js';

// Which color is chosen after removing one: the same as before or, if it is the one
// removed, the place to add another. `count`: how many there were.
export const chosenAfter = (removed, chosen, count) => (chosen === removed ? count - 1 : chosen > removed ? chosen - 1 : chosen);

// Fills `box`. `onChoose` and `onRemove` receive an index. Returns { draw }.
export function createNumberedColors(box, onChoose, onRemove) {
  let count = 0;
  const items = Array.from({ length: MAX_COLORS }, (_, index) => {
    const swatch = element('i'), number = element('span');
    const chip = button('', () => onChoose(index), { className: 'chip' });
    chip.append(number, swatch);
    const remove = button('×', () => {
      onRemove(index);
      items[Math.min(index, count - 1)].chip.focus(); // the button may be gone
    }, { className: 'remove' });
    return { item: element('div', { className: 'swatch' }, chip, remove), chip, swatch, number, remove };
  });
  box.append(...items.map(({ item }) => item));

  return {
    draw(colors, chosen, t) {
      count = colors.length;
      box.classList.toggle('single', count === 1);
      items.forEach(({ item, chip, swatch, number, remove }, index) => {
        const isColor = index < count, numbered = (key) => t.ui[key].replace('{n}', index + 1);
        item.hidden = index > count;
        item.classList.toggle('add', !isColor);
        chip.ariaPressed = String(index === chosen);
        chip.ariaLabel = chip.title = isColor ? numbered('picker') : t.ui.add;
        number.textContent = number.dataset.bold = isColor ? index + 1 : '+'; // see app.css
        swatch.style.background = isColor ? formatHex(colors[index]) : '';
        remove.ariaLabel = remove.title = numbered('removeColor');
      });
    },
  };
}
