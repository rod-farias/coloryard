// SPDX-License-Identifier: GPL-3.0-or-later
//
// The image that the colors come from, with a numbered dot where each one is. A click
// on the image changes the chosen color. The image is only in memory.
import { $, button, element } from './dom.js';
import { formatHex } from './engine/color.js';
import { colorAt } from './engine/image.js';
import { MAX_COLORS } from './engine/palette.js';

const WIDTH = 380, HEIGHT = 220;
const AIM = 2; // how far from the click, on the screen, to look for a clean color

// `onChange` receives the new colors, and `onPicture` is called when what the mockups
// show has changed. Returns { open, draw, picture, hasImage }. The image stays while
// the page shows the other way to start.
export function createImagePanel(onChange, onPicture) {
  let image = null; // see image-reader.js
  let colors = [], t = null;
  let spots = new Map(); // where each color taken from the image is, by its HEX code
  let chosen = 0; // index of the color to change; after the last one, to add another
  let message = null;

  const chips = Array.from({ length: MAX_COLORS }, (_, index) => {
    const swatch = element('i'), number = element('span');
    const chip = button('', () => choose(index));
    chip.append(number, swatch);
    return { chip, swatch, number };
  });
  $('image-colors').append(...chips.map(({ chip }) => chip));

  function choose(index) {
    chosen = index;
    message = null;
    drawAll();
  }

  const foundColors = () => image.colors.map(({ rgb }) => rgb);
  const sameColors = (some, others) => some.map(formatHex).join() === others.map(formatHex).join();

  function resetSpots() {
    spots = new Map(image.colors.map(({ rgb, x, y }) => [formatHex(rgb), { x, y }]));
  }

  function look(event) {
    const { left, top, width, height } = $('image').getBoundingClientRect();
    const x = (event.clientX - left) / width, y = (event.clientY - top) / height;
    return { x, y, rgb: colorAt(image.pixels, x, y, AIM * image.pixels.width / width) };
  }

  function pick(event) {
    const { x, y, rgb } = look(event);
    if (!rgb) { message = t.ui.imageClear; return drawAll(); }
    const hex = formatHex(rgb), repeated = colors.findIndex((color) => formatHex(color) === hex);
    message = null;
    if (repeated >= 0 && repeated !== chosen) {
      message = t.ui.imageRepeated.replace('{n}', repeated + 1);
      return drawAll();
    }
    spots.set(hex, { x, y });
    onChange(colors.toSpliced(chosen, 1, rgb));
  }

  function showPointer(event) {
    const { rgb } = look(event);
    $('image-pointer').classList.toggle('shown', rgb !== null);
    if (!rgb) return;
    const [swatch, code] = $('image-pointer').children;
    swatch.style.background = code.textContent = formatHex(rgb);
  }

  $('image').addEventListener('click', pick);
  $('image').addEventListener('pointermove', showPointer);
  $('image').addEventListener('pointerleave', () => $('image-pointer').classList.remove('shown'));
  $('image-again').addEventListener('click', () => {
    if ($('image-again').ariaDisabled === 'true') return;
    resetSpots();
    message = null;
    onChange(foundColors());
  });
  $('image-cut').addEventListener('change', onPicture);

  let shown = false;

  function drawAll() {
    $('image-panel').hidden = !image || !shown;
    if (!image) return;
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
    $('image-spots').replaceChildren(...colors.flatMap((rgb, index) => {
      const spot = spots.get(formatHex(rgb));
      if (!spot) return []; // typed, or taken from elsewhere
      // The numbers beside the image do the same with the keyboard.
      const dot = button(String(index + 1), () => choose(index), { tabIndex: -1, className: index === chosen ? 'chosen' : '' });
      dot.style.left = `${spot.x * 100}%`;
      dot.style.top = `${spot.y * 100}%`;
      return [dot];
    }));
    $('image-again').ariaDisabled = String(sameColors(colors, foundColors()));
    $('image-message').textContent = message
      ?? (chosen < colors.length ? t.ui.imageChanges.replace('{n}', chosen + 1) : t.ui.imageAdds);
  }

  return {
    hasImage: () => image !== null,
    // What the mockups show, as mockup() in dom.js wants it, or null without an image.
    picture() {
      if (!image) return null;
      return $('image-cut').checked ? { canvas: image.cut, background: null } : image;
    },
    // Shows a new image. The caller sets its colors next.
    open(newImage) {
      image = newImage;
      resetSpots();
      message = null;
      $('image-cut').checked = false;
      $('image-cut-label').hidden = !image.cut;
      chosen = image.colors.length; // to add one, if there is room
      const { width, height } = image.pixels, scale = Math.min(WIDTH / width, HEIGHT / height);
      $('image').src = image.url;
      $('image-box').style.width = `${Math.max(1, width * scale)}px`;
      $('image-box').style.height = `${Math.max(1, height * scale)}px`;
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
