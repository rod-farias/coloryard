// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the library is kept: a file of the app or, when the page is opened in a browser
// while developing, the storage of the browser.
const KEY = 'library';
const app = () => globalThis.tiny?.api;

export const readLibrary = async () => (app() ? app().call('readLibrary') : localStorage.getItem(KEY));
export const writeLibrary = async (text) => (app() ? app().call('writeLibrary', { text }) : localStorage.setItem(KEY, text));
// Keeps a copy of a library that could not be understood, and returns its name.
export async function setLibraryAside() {
  if (app()) return app().call('setLibraryAside');
  localStorage.setItem(KEY + '-old', localStorage.getItem(KEY));
  return KEY + '-old';
}
