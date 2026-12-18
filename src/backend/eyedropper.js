// SPDX-License-Identifier: GPL-3.0-or-later
//
// Picks colors from a frozen image of the screen:
//   hide the main window -> capture -> the page loads the image -> show it fullscreen
import { pixelInRegion, screenRegion } from './screen.js';

const WINDOW = 'eyedropper';
// For the desktop to finish hiding the main window, or it would be in the picture.
// Xfce took between 16 and 33 ms.
const HIDE_DELAY_MS = 80;
// If the page cannot show the image by then, give the main window back.
const FREEZE_TIMEOUT_MS = 10000;
// The window takes about 100 MB, so it closes when nobody has used it for a while.
const IDLE_MS = 60000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createEyedropper(app, { idleMs = IDLE_MS, hideDelayMs = HIDE_DELAY_MS } = {}) {
  let page = null; // the open window, as a promise that resolves when it has loaded
  let closing = null; // while it closes, a promise that resolves when it has closed
  let idleTimer;
  let current = null; // the pick in progress: { max, resolve, reject, timer, shot, screen, region }

  // Screenshots may show private things: they are deleted as soon as they are read.
  async function discardShot(pick) {
    const { shot } = pick;
    pick.shot = null;
    if (shot) await tjs.remove(shot.path).catch((error) => console.error('Could not delete the screenshot:', error));
  }

  async function finish({ hexes = null, error = null }) {
    const pick = current;
    if (!pick) return;
    current = null;
    clearTimeout(pick.timer);
    // It stays fullscreen while hidden, so the next time opens without a transition.
    if (page) app.window(WINDOW).hide({ app: false });
    app.show();
    closeWhenIdle();
    await discardShot(pick);
    if (error) pick.reject(new Error(error)); else pick.resolve(hexes);
  }

  function closeWhenIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!page || current) return;
      closing = Promise.withResolvers();
      app.window(WINDOW).close();
    }, idleMs);
  }

  // Opens the hidden window, or keeps the one there is.
  async function prepare() {
    clearTimeout(idleTimer);
    await closing?.promise;
    if (!page) {
      page = Promise.withResolvers();
      app.win.open(WINDOW, {
        page: 'eyedropper.html', title: 'Coloryard eyedropper', size: '800x600', show: false,
        chrome: { frame: false, menu: false, transparent: true },
      });
    }
    if (!current) closeWhenIdle();
  }

  async function freeze(pick) {
    await prepare();
    await page.promise;
    if (pick !== current) return; // too late: it has already failed
    app.hide({ app: false });
    await sleep(hideDelayMs);
    pick.screen = (await app.mousePosition()).screen;
    pick.shot = await app.captureScreen(pick.screen.id);
    if (pick !== current) return discardShot(pick);
    pick.region = screenRegion(pick.shot, pick.screen);
    // Access to this one file, instead of to the whole folder.
    const grant = await app.files.grant(WINDOW, pick.shot.path, { kind: 'file' });
    app.window(WINDOW).push('freeze', { grant, region: pick.region, max: pick.max });
  }

  return {
    prepare,
    loaded: () => page?.resolve(),
    // The window has closed, on its own or because the person closed it.
    closed() {
      const expected = closing;
      page = closing = null;
      if (expected) expected.resolve(); else finish({});
    },
    pick(max = 1) {
      if (current) return null;
      return new Promise((resolve, reject) => {
        const pick = current = { max, resolve, reject };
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
