// SPDX-License-Identifier: GPL-3.0-or-later
//
// Pasted images: on some systems the page is not allowed to see them, but tinyjs is.
import { fileName, toBase64 } from './files.js';

const LARGEST = 60 * 1024 * 1024; // in bytes; larger ones would stop the app for too long

// Resolves to { name, base64 }, to 'text' when there is only text, or to null when
// there is nothing to use. The page decides whether the file is an image.
export async function readImage(clipboard) {
  const { kind, image, paths } = await clipboard.read();
  const path = kind === 'image' ? image : kind === 'files' ? paths?.[0] : null;
  if (!path) return kind === 'text' ? 'text' : null;
  try {
    if ((await tjs.stat(path)).size > LARGEST) throw new Error('the image is too large');
    return { name: fileName(path), base64: toBase64(await tjs.readFile(path)) };
  } finally {
    // tinyjs leaves the copied image in a temporary file. Coloryard keeps no images.
    if (kind === 'image') await tjs.remove(path).catch(console.error);
  }
}
