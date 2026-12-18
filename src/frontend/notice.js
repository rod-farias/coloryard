// SPDX-License-Identifier: GPL-3.0-or-later
import { $, button } from './dom.js';

const SHORT_MS = 2500, LONG_MS = 8000;
let timer;

export const hideNotice = () => $('notice').classList.remove('shown');

// Shows a message for a moment. `action` adds a button: { text, run }. With `long`, or
// with an action, there is more time to read it.
export function notify(text, { action, long = false } = {}) {
  $('notice').replaceChildren(text);
  if (action) $('notice').append(button(action.text, () => { hideNotice(); action.run(); }));
  $('notice').classList.add('shown');
  clearTimeout(timer);
  timer = setTimeout(hideNotice, action || long ? LONG_MS : SHORT_MS);
}
