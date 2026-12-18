// SPDX-License-Identifier: GPL-3.0-or-later
import { createEyedropper } from './eyedropper.js';
import { createLibrary } from './library.js';

let eyedropper, library;

export const api = {
  readLibrary: () => library.read(),
  writeLibrary: ({ text }) => library.write(text),
  setLibraryAside: () => library.setAside(),

  // Optional: makes the next pickColors faster.
  prepareEyedropper: () => eyedropper.prepare(),
  // Resolves to a list of one to `max` '#rrggbb', or to null when the person cancels.
  pickColors: ({ max }) => eyedropper.pick(max),
  // The rest is for the eyedropper page.
  eyedropperLoaded: () => eyedropper.loaded(),
  eyedropperFrozen: () => eyedropper.frozen(),
  eyedropperPointer: () => eyedropper.pointer(),
  eyedropperDone: (result) => eyedropper.done(result),
};

export function init(app) {
  eyedropper = createEyedropper(app);
  library = createLibrary(async () => (await app.paths()).data);
}

// tinyjs waits for this before closing.
export const onQuit = () => library.flush();

// The hidden eyedropper window must not keep the app alive.
export function onWindowClosed(id, app) {
  if (id === 'main') app.quit(); else eyedropper.closed();
}
