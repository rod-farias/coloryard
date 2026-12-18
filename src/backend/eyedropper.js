// SPDX-License-Identifier: GPL-3.0-or-later
//
// Picks a color from a frozen image of the screen:
//   hide the main window -> capture -> the page loads the image -> show it fullscreen
import { pixelInRegion, screenRegion } from './screen.js';

const WINDOW = 'eyedropper';
const HIDE_DELAY_MS = 200; // for the desktop to finish hiding the main window
// If the page cannot show the image by then, give the main window back.
const FREEZE_TIMEOUT_MS = 10000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createEyedropper(app) {
  let markLoaded;
  const pageLoaded = new Promise((resolve) => { markLoaded = resolve; });
  let opened = false;
  let current = null; // the pick in progress: { resolve, reject, timer, shot, screen, region }

  // Screenshots may show private things: they are deleted as soon as they are read.
  async function discardShot(pick) {
    const { shot } = pick;
    pick.shot = null;
    if (shot) await tjs.remove(shot.path).catch((error) => console.error('Could not delete the screenshot:', error));
  }

  async function finish({ hex = null, error = null }) {
    const pick = current;
    if (!pick) return;
    current = null;
    clearTimeout(pick.timer);
    // It stays fullscreen while hidden, so the next time opens without a transition.
    app.window(WINDOW).hide({ app: false });
    app.show();
    await discardShot(pick);
    if (error) pick.reject(new Error(error)); else pick.resolve(hex);
  }

  // The window takes about 100 MB, so it only opens when it is about to be used. Then
  // it stays, hidden, to be faster the next time.
  function prepare() {
    if (opened) return;
    opened = true;
    app.win.open(WINDOW, {
      page: 'eyedropper.html', title: 'Coloryard eyedropper', size: '800x600', show: false,
      chrome: { frame: false, menu: false, transparent: true },
    });
  }

  async function freeze(pick) {
    prepare();
    await pageLoaded;
    app.hide({ app: false });
    await sleep(HIDE_DELAY_MS);
    pick.screen = (await app.mousePosition()).screen;
    pick.shot = await app.captureScreen(pick.screen.id);
    if (pick !== current) return discardShot(pick); // too late: it has already failed
    pick.region = screenRegion(pick.shot, pick.screen);
    // Access to this one file, instead of to the whole folder.
    const grant = await app.files.grant(WINDOW, pick.shot.path, { kind: 'file' });
    app.window(WINDOW).push('freeze', { grant, region: pick.region });
  }

  return {
    prepare,
    loaded: () => markLoaded(),
    pick() {
      if (current) return null;
      return new Promise((resolve, reject) => {
        const pick = current = { resolve, reject };
        pick.timer = setTimeout(() => finish({ error: 'The eyedropper took too long' }), FREEZE_TIMEOUT_MS);
        freeze(pick).catch((error) => finish({ error: String(error) }));
      });
    },
    // The page has the image.
    async frozen() {
      if (!current) return false;
      clearTimeout(current.timer);
      await discardShot(current);
      // Fullscreen first: showing a normal window and then growing it flickers.
      app.window(WINDOW).setFullscreen(true, { screen: current.screen.id });
      app.window(WINDOW).show();
      return true;
    },
    async pointer() {
      return current && pixelInRegion(await app.mousePosition(), current.screen, current.region);
    },
    done: (result) => finish(result),
  };
}
