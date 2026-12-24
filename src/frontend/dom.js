// SPDX-License-Identifier: GPL-3.0-or-later
import { formatHex } from './engine/color.js';
import { cssVariables } from './engine/css.js';
import { colorDistance } from './engine/vision.js';
import { smaller } from './image-reader.js';

const VISIBLE = 0.01; // from this distance the background of an image shows on the page

export const $ = (id) => document.getElementById(id);

export function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export const button = (text, onclick, properties) => element('button', { type: 'button', textContent: text, onclick, ...properties });

// A row of tabs: buttons with role="tab" and a value. A click or the arrows, Home and End
// choose one, as in any program; Tab goes on to what the tab shows. `choose(value)` must
// call showTabs to mark it.
export function createTabs(list, choose) {
  const tabs = [...list.children];
  for (const tab of tabs) tab.addEventListener('click', () => choose(tab.value));
  list.addEventListener('keydown', (event) => {
    const at = tabs.findIndex((tab) => tab.ariaSelected === 'true');
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const tab = tabs[(to + tabs.length) % tabs.length];
    choose(tab.value);
    tab.focus();
  });
  return tabs;
}

export function showTabs(tabs, value) {
  for (const tab of tabs) {
    tab.ariaSelected = String(tab.value === value);
    tab.tabIndex = tab.value === value ? 0 : -1;
  }
}

// Opens a window from the click on a button. On closing, the window gives the focus back
// to that button: when the mouse opened it, the button lets it go too, so that it does not
// stay outlined. From the keyboard it keeps it, so as not to lose the place.
export function openDialog(dialog, click) {
  const opener = click.currentTarget;
  dialog.showModal();
  if (click.detail === 0) return; // Enter or Space
  dialog.addEventListener('close', () => { if (document.activeElement === opener) opener.blur(); }, { once: true });
}

// The picture with `width` pixels, made once for each width: the mockups are drawn again
// and again while a slider moves.
const fitted = new WeakMap();
function fit(canvas, width) {
  if (!fitted.has(canvas)) fitted.set(canvas, new Map());
  const sizes = fitted.get(canvas);
  if (!sizes.has(width)) sizes.set(width, smaller(canvas, width / canvas.width * Math.max(canvas.width, canvas.height)));
  return sizes.get(width);
}

const paint = (copy, source) => {
  Object.assign(copy, { width: source.width, height: source.height });
  copy.getContext('2d').drawImage(source, 0, 0);
};

// Once on the page, the copy is drawn again with one pixel for each pixel of the screen,
// because the browser does not soften the edges when it makes a canvas smaller. While it
// is hidden it has no size yet, so it waits.
let resized;
const whenShown = (copy) => {
  resized ??= new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      const width = Math.round(contentRect.width * devicePixelRatio);
      if (width === 0) continue;
      resized.unobserve(target);
      if (width < target.width) paint(target, fit(target.picture, width));
    }
  });
  resized.observe(copy);
};

// A copy of the picture. It is a canvas because it shows at once, while an image would
// blink when the mockups are drawn again and again.
function copyPicture({ canvas, background }, behind, maxWidth) {
  const copy = element('canvas');
  paint(copy, fit(canvas, Math.min(maxWidth, canvas.width)));
  copy.picture = canvas;
  whenShown(copy);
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
