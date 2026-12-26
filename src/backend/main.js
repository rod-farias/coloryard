// SPDX-License-Identifier: GPL-3.0-or-later
import { readImage } from './clipboard.js';
import { createEyedropper } from './eyedropper.js';
import { saveFile } from './files.js';
import { createLibrary } from './library.js';
import { removeOwnMenuEntry } from './menu.js';
import { focusPage, isWindows } from './windows.js';

let eyedropper, library;

export const api = {
  readLibrary: () => library.read(),
  writeLibrary: ({ text }) => library.write(text),
  setLibraryAside: () => library.setAside(),
  // { name, type, base64 } -> the name of the saved file, or null if cancelled.
  saveFile: (file, app) => saveFile(app.dialog, file),
  // The image in the clipboard; see clipboard.js.
  readClipboardImage: (_, app) => readImage(app.clipboard),
  // After the file dialog of the page; see windows.js.
  focusPage: () => isWindows() && focusPage('Coloryard'),

  // On Wayland, where tinyjs cannot capture the screen but the desktop may.
  canUsePortal: () => eyedropper.canUsePortal(),
  // After a 'denied', so that the next pickColors asks the person again.
  forgetDenied: () => eyedropper.forgetNo(),
  // Optional: makes the next pickColors faster.
  prepareEyedropper: () => eyedropper.prepare(),
  // Resolves to a list of one to `max` '#rrggbb', to null when the person
  // cancels, or to 'denied' when they do not allow screenshots.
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
  removeOwnMenuEntry('cl.ffr.coloryard');
}

// tinyjs waits for this before closing.
export const onQuit = () => library.flush();

// The hidden eyedropper window must not keep the app alive.
export function onWindowClosed(id, app) {
  if (id === 'main') app.quit(); else eyedropper.closed();
}
