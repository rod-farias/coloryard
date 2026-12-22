// SPDX-License-Identifier: GPL-3.0-or-later
import { formatHex } from './engine/color.js';
import { cssVariables } from './engine/css.js';
import { colorDistance } from './engine/vision.js';

const VISIBLE = 0.01; // from this distance the background of an image shows on the page

export const $ = (id) => document.getElementById(id);

export function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export const button = (text, onclick, properties) => element('button', { type: 'button', textContent: text, onclick, ...properties });

// Opens a window from the click on a button. On closing, the window gives the focus back
// to that button: when the mouse opened it, the button lets it go too, so that it does not
// stay outlined. From the keyboard it keeps it, so as not to lose the place.
export function openDialog(dialog, click) {
  const opener = click.currentTarget;
  dialog.showModal();
  if (click.detail === 0) return; // Enter or Space
  dialog.addEventListener('close', () => { if (document.activeElement === opener) opener.blur(); }, { once: true });
}

// A copy of the picture. It is a canvas because it shows at once, while an image would
// blink when the mockups are drawn again and again.
function copyPicture({ canvas, background }, behind, maxWidth) {
  const scale = Math.min(1, maxWidth / canvas.width), [width, height] = [canvas.width, canvas.height].map((side) => Math.max(1, Math.round(side * scale)));
  const copy = element('canvas', { width, height }), context = copy.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, width, height);
  if (background && colorDistance(background, behind) > VISIBLE) {
    copy.className = 'framed';
    copy.style.background = formatHex(background);
  }
  return copy;
}

// A layout of mockups.js, painted with a color system. `picture` is { canvas, background }
// for a layout with a place for it; `background` is null when it has no plain one.
export function mockup(html, system, picture) {
  const box = element('div', { innerHTML: html, inert: true });
  for (const [name, rgb] of cssVariables(system)) box.style.setProperty(name, formatHex(rgb));
  for (const place of box.querySelectorAll('.m-picture')) place.append(copyPicture(picture, system.roles[place.dataset.on], Number(place.dataset.width)));
  return box;
}

// While the pointer drags, do things at most once per frame.
export function oncePerFrame(action) {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; action(); });
  };
}
