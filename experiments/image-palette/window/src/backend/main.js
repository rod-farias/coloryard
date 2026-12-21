// SPDX-License-Identifier: GPL-3.0-or-later
//
// A page can only read its own folder, so the code it shares with the app and with
// the rest of the experiment is copied into it, keeping the relative paths.
const REPOSITORY = '../../..';
const SHARED = 'src/frontend/shared';
const LARGEST = 60 * 1024 * 1024;
const FILES = ['experiments/image-palette/extract.js', 'experiments/image-palette/background.js',
  'src/frontend/mockups.js', 'src/frontend/mockups.css', 'src/frontend/locales/en.js'];

async function copy(path) {
  const to = `${tjs.cwd}/${SHARED}/${path}`;
  await tjs.makeDir(to.slice(0, to.lastIndexOf('/')), { recursive: true }).catch(() => {});
  await tjs.writeFile(to, await tjs.readFile(`${tjs.cwd}/${REPOSITORY}/${path}`));
}

async function copyShared() {
  const engine = 'src/frontend/engine', files = [...FILES];
  for await (const { name } of await tjs.readDir(`${tjs.cwd}/${REPOSITORY}/${engine}`)) if (name.endsWith('.js')) files.push(`${engine}/${name}`);
  for (const file of files) await copy(file);
}
const ready = copyShared();

async function readBase64(path) {
  if ((await tjs.stat(path)).size > LARGEST) throw new Error('the file is too large');
  const bytes = await tjs.readFile(path);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { name: path.split(/[\\/]/).pop(), base64: btoa(text) };
}

export const api = {
  ready: async () => { await ready; },
  // What tinyjs sees in the clipboard: { kind, file }, where file may be missing.
  async readClipboard(_, app) {
    const { kind, image, paths } = await app.clipboard.read();
    const path = kind === 'image' ? image : kind === 'files' ? paths?.[0] : null;
    return { kind, file: path ? await readBase64(path) : null };
  },
};
