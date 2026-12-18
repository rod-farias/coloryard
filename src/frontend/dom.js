// SPDX-License-Identifier: GPL-3.0-or-later
import { formatHex } from './engine/color.js';
import { cssVariables } from './engine/css.js';

export const $ = (id) => document.getElementById(id);

export function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export const button = (text, onclick, properties) => element('button', { type: 'button', textContent: text, onclick, ...properties });

// A layout of mockups.js, painted with a color system.
export function mockup(html, system) {
  const box = element('div', { innerHTML: html, inert: true });
  for (const [name, rgb] of cssVariables(system)) box.style.setProperty(name, formatHex(rgb));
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
