// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways to bring an image in: a button, dropping a file and pasting. Where the page
// is not given a dropped file or a pasted image, as on Linux, tinyjs is asked for it.
import { $ } from './dom.js';

const OTHER_ROUTE_MS = 300; // both routes may bring the same file, in any order
const NO_FILE_MS = 1000;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export function toFile({ name, base64 }) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new File([bytes], name, { type: TYPES[name.split('.').pop().toLowerCase()] ?? '' });
}

// Text that is dragged or pasted, not a file nor a link to one.
export const isText = (types) => types.includes('text/plain') && !types.includes('Files') && !types.includes('text/uri-list');

const isTextField = (node) => node.matches?.('input:is([type="text"], [type="search"], [type="number"])') ?? false;

// `onImage` receives a File, which may turn out not to be an image. `onProblem`
// receives the key of a text in `ui`.
export function createImageInput(onImage, onProblem) {
  // Buttons
  for (const id of ['image-choose', 'image-change']) $(id).addEventListener('click', () => $('image-file').click());
  $('image-file').addEventListener('change', () => {
    const [file] = $('image-file').files;
    if (file) onImage(file);
    $('image-file').value = ''; // so that the same file can be chosen again
  });

  // With or without a file, or on Windows the keys would do nothing until the next click.
  for (const type of ['change', 'cancel']) $('image-file').addEventListener(type, () => {
    globalThis.tiny?.api.call('focusPage').catch(console.error);
  });

  // Drop
  let drops = 0, taken = 0; // number of the last drop, and of the last one that gave a file
  let pageAt = -Infinity, pathAt = -Infinity;
  // The first route to arrive starts a drop; the other one, soon after, is the same.
  const dropNumber = (otherAt) => (performance.now() - otherAt < NO_FILE_MS ? drops : ++drops);
  const take = (number, file) => {
    if (taken === number) return;
    taken = number;
    onImage(file);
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
    const file = [...files].find(({ type }) => type.startsWith('image/')) ?? files[0];
    if (file || !inField) event.preventDefault();
    if (file) return onImage(file);
    if (!globalThis.tiny) return;
    try {
      const found = await tiny.api.call('readClipboardImage');
      if (found?.base64) onImage(toFile(found));
      else if (!found) onProblem('imageNotCopied');
    } catch (error) {
      console.error(error);
      onProblem('imageFailed');
    }
  });
}
