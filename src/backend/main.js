// SPDX-License-Identifier: GPL-3.0-or-later
import { createEyedropper } from './eyedropper.js';

let eyedropper;

export const api = {
  // Optional: makes the next pickColor faster.
  prepareEyedropper: () => eyedropper.prepare(),
  // Resolves to '#rrggbb', or to null when the person cancels.
  pickColor: () => eyedropper.pick(),
  // The rest is for the eyedropper page.
  eyedropperLoaded: () => eyedropper.loaded(),
  eyedropperFrozen: () => eyedropper.frozen(),
  eyedropperPointer: () => eyedropper.pointer(),
  eyedropperDone: (result) => eyedropper.done(result),
};

export function init(app) {
  eyedropper = createEyedropper(app);
}

// The hidden eyedropper window must not keep the app alive.
export function onWindowClosed(id, app) {
  if (id === 'main') app.quit(); else eyedropper.closed();
}
