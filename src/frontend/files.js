// SPDX-License-Identifier: GPL-3.0-or-later
//
// Saving exported files: through the app, which asks where, or, when the page is
// opened in a browser while developing, as a download.

export function toBase64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

// A name that every system accepts for a file.
export const safeFileName = (name) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').replace(/^[\s.]+|[\s.]+$/g, '') || 'Coloryard';

// Resolves to the name of the saved file, or to null when the person cancels.
export async function saveFile({ name, type, bytes }) {
  name = safeFileName(name);
  if (globalThis.tiny) return tiny.api.call('saveFile', { name, type, base64: toBase64(bytes) });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bytes]));
  link.download = `${name}.${type}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return link.download;
}
