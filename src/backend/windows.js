// SPDX-License-Identifier: GPL-3.0-or-later
//
// What tinyjs does not offer on Windows, asked directly to the system.

export const isWindows = () => tjs.env?.OS === 'Windows_NT';

// The names that tinyjs gives to its kinds of window.
export const MAIN_WINDOW = 'webview', OTHER_WINDOW = 'TinyjsSecondary';
const TRANSITIONS_FORCEDISABLED = 3; // DWMWA_TRANSITIONS_FORCEDISABLED

const wide = (text) => new Uint8Array(Uint16Array.from([...text + '\0'].map((letter) => letter.charCodeAt(0))).buffer);

// Makes a window appear and disappear at once, without fading. Its length changes from
// one computer to another, and a screenshot in the middle of it shows a ghost.
// Resolves to whether it worked.
export async function stopFading(kind, title, loadFfi = () => import('tjs:ffi')) {
  try {
    const { dlopen } = await loadFfi();
    const { FindWindowExW } = dlopen('user32.dll', { FindWindowExW: { args: ['ptr', 'ptr', 'ptr', 'ptr'], returns: 'ptr' } }).symbols;
    const { DwmSetWindowAttribute } = dlopen('dwmapi.dll', { DwmSetWindowAttribute: { args: ['ptr', 'u32', 'ptr', 'u32'], returns: 'i32' } }).symbols;
    const yes = new Uint8Array([1, 0, 0, 0]);
    let found = 0, failed = 0;
    // Every window with that name: another Coloryard may be open.
    for (let window = null; (window = FindWindowExW(null, window, wide(kind), wide(title)));) {
      found++;
      const result = DwmSetWindowAttribute(window, TRANSITIONS_FORCEDISABLED, yes, yes.length);
      if (result !== 0) {
        failed++;
        console.error(`Could not stop the fading of the window: 0x${(result >>> 0).toString(16)}`);
      }
    }
    if (!found) console.error('Could not stop the fading: window not found: ' + title);
    return found > 0 && failed === 0;
  } catch (error) {
    console.error('Could not stop the fading of the window:', error);
    return false;
  }
}
