// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exported files: the page makes the bytes, and the person chooses where they go.

export const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const fileName = (path) => path.split(/[\\/]/).pop();

// Asks where to save, with `name` filled in, and writes the file there.
// Resolves to the name of the file, or to null when the person cancels.
export async function saveFile(dialog, { name, type, base64 }) {
  const path = await dialog.saveFile({ types: [type], name });
  if (!path) return null;
  await tjs.writeFile(path, fromBase64(base64));
  return fileName(path);
}
