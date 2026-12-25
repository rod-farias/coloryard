// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways to bring a file in, an image or one to read colors from: the buttons,
// dropping a file and pasting. Where the page is not given a dropped file or a pasted
// image, as on Linux, tinyjs is asked for it.
import { $ } from './dom.js';

const OTHER_ROUTE_MS = 300; // both routes may bring the same file, in any order
const NO_FILE_MS = 1000;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

const STYLESHEETS = ['css', 'scss', 'sass', 'less', 'txt'];
// The last row, of old versions, cannot be read, but the person is told what to do.
const OFFICE = ['pptx', 'pptm', 'potx', 'potm', 'ppsx', 'ppsm', 'thmx', 'docx', 'docm', 'dotx', 'dotm', 'xlsx', 'xlsm', 'xltx', 'xltm',
  'ppt', 'pps', 'pot', 'doc', 'dot', 'xls', 'xlt'];

const PALETTES = ['gpl', 'ase', 'soc', 'json'];

// 'image', 'stylesheet', 'office', 'palette' or null, by its type or else by the end of its name.
export function kindOf({ name, type }) {
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (type.startsWith('image/') || extension in TYPES) return 'image';
  if (type === 'text/css' || STYLESHEETS.includes(extension)) return 'stylesheet';
  if (OFFICE.includes(extension)) return 'office';
  if (PALETTES.includes(extension)) return 'palette';
  return null;
}

export function toFile({ name, base64 }) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new File([bytes], name, { type: TYPES[name.split('.').pop().toLowerCase()] ?? '' });
}

// Text that is dragged or pasted, not a file nor a link to one.
export const isText = (types) => types.includes('text/plain') && !types.includes('Files') && !types.includes('text/uri-list');

const isTextField = (node) => node.matches?.('input:is([type="text"], [type="search"], [type="number"])') ?? false;

// `onFile` receives a File, which may turn out not to be what its name says. `onText`
// receives text pasted outside a text field, and returns true when it takes it.
// `onProblem` receives the key of a text in `ui`.
export function createFileInput(onFile, onText, onProblem) {
  // Buttons
  for (const [input, ...buttons] of [['image-file', 'image-choose', 'image-change'], ['source-file', 'source-choose', 'source-change']]) {
    for (const id of buttons) $(id).addEventListener('click', () => $(input).click());
    $(input).addEventListener('change', () => {
      const [file] = $(input).files;
      if (file) onFile(file);
      $(input).value = ''; // so that the same file can be chosen again
    });
    // With or without a file, or on Windows the keys would do nothing until the next click.
    for (const type of ['change', 'cancel']) $(input).addEventListener(type, () => {
      globalThis.tiny?.api.call('focusPage').catch(console.error);
    });
  }

  // Drop
  let drops = 0, taken = 0; // number of the last drop, and of the last one that gave a file
  let pageAt = -Infinity, pathAt = -Infinity;
  // The first route to arrive starts a drop; the other one, soon after, is the same.
  const dropNumber = (otherAt) => (performance.now() - otherAt < NO_FILE_MS ? drops : ++drops);
  const take = (number, file) => {
    if (taken === number) return;
    taken = number;
    onFile(file);
  };
  for (const type of ['dragenter', 'dragover']) addEventListener(type, (event) => {
    if (isText([...event.dataTransfer.types])) return; // into a text field, as always
    event.preventDefault();
    document.body.classList.add('dropping');
  });
  addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', async (event) => {
    document.body.classList.remove('dropping');
    const { files, types } = event.dataTransfer;
    if (isText([...types])) return;
    event.preventDefault(); // or the page would be replaced by the file
    const [file] = files, number = dropNumber(pathAt);
    pageAt = performance.now();
    if (file) return take(number, file);
    await wait(NO_FILE_MS);
    if (drops === number && pathAt < pageAt - NO_FILE_MS) onProblem('imageNotFile');
  });
  globalThis.tiny?.win.onDrop(async ([path]) => {
    document.body.classList.remove('dropping');
    const number = dropNumber(pageAt);
    pathAt = performance.now();
    await wait(OTHER_ROUTE_MS);
    if (taken === number) return;
    try {
      take(number, await (await tiny.files.fromDrop(path)).getFile());
    } catch (error) {
      console.error(error);
      onProblem('imageFailed');
    }
  });

  // Paste
  addEventListener('paste', async (event) => {
    const { files, types } = event.clipboardData;
    const inField = isTextField(event.target);
    if (inField && isText([...types])) return;
    if (isText([...types]) && onText(event.clipboardData.getData('text/plain'))) return event.preventDefault();
    const file = [...files].find(({ type }) => type.startsWith('image/')) ?? files[0];
    if (file || !inField) event.preventDefault();
    if (file) return onFile(file);
    if (!globalThis.tiny) return;
    try {
      const found = await tiny.api.call('readClipboardImage');
      if (found?.base64) onFile(toFile(found));
      else if (!found) onProblem('imageNotCopied');
    } catch (error) {
      console.error(error);
      onProblem('imageFailed');
    }
  });
}
