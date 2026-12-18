// SPDX-License-Identifier: GPL-3.0-or-later
//
// The file with the saved palettes. Its content is the business of the interface;
// see src/frontend/library.js.
const FILE = 'library.json';
const WRITE_DELAY_MS = 300; // a drag changes the palette many times per second

const isMissing = (error) => error.code === 'ENOENT';

export function createLibrary(getFolder, { delayMs = WRITE_DELAY_MS } = {}) {
  let waiting = null; // the next write: { text, promise, resolve, reject, timer }
  let last = Promise.resolve(); // writes go one after the other

  async function writeNow({ text, resolve, reject }) {
    try {
      const path = `${await getFolder()}/${FILE}`;
      // Replacing the file at once: a power cut leaves the old one or the new one.
      await tjs.writeFile(path + '.new', text);
      await tjs.rename(path + '.new', path);
      resolve();
    } catch (error) {
      reject(error);
    }
  }

  function flush() {
    if (waiting) {
      const write = waiting;
      waiting = null;
      clearTimeout(write.timer);
      last = last.then(() => writeNow(write));
    }
    return last;
  }

  return {
    // The text of the file, or null when there is none yet.
    async read() {
      try {
        return new TextDecoder().decode(await tjs.readFile(`${await getFolder()}/${FILE}`));
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
    // Resolves once it is on disk. Writes close in time become one.
    write(text) {
      if (!waiting) {
        waiting = Promise.withResolvers();
        waiting.timer = setTimeout(flush, delayMs);
      }
      waiting.text = text;
      return waiting.promise;
    },
    // Writes what is pending without waiting, for when the app closes.
    flush,
    // Keeps a copy of a file that the app does not understand. Returns its name.
    async setAside() {
      const folder = await getFolder(), name = `library-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.json`;
      await tjs.writeFile(`${folder}/${name}`, await tjs.readFile(`${folder}/${FILE}`));
      return name;
    },
  };
}
