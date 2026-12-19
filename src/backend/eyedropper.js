// SPDX-License-Identifier: GPL-3.0-or-later
//
// Picks colors from a frozen image of the screen:
//   hide the main window -> capture -> the page loads the image -> show it fullscreen
import { pixelInRegion, screenRegion } from './screen.js';
import { isWindows, MAIN_WINDOW, OTHER_WINDOW, stopFading } from './windows.js';

const WINDOW = 'eyedropper', TITLE = 'Coloryard eyedropper';
// For the desktop to finish hiding the main window, or it would be in the picture.
// Xfce took between 16 and 33 ms.
const HIDE_DELAY_MS = 80;
// Only if Windows insists on fading the window out: 250 ms was not enough.
const FADE_DELAY_MS = 600;
// If the page cannot show the image by then, give the main window back.
const FREEZE_TIMEOUT_MS = 10000;
// The window takes about 100 MB, so it closes when nobody has used it for a while.
const IDLE_MS = 60000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Only the main window matters for the screenshot; the magnifier just looks better.
async function stopFadingBoth() {
  const [main] = await Promise.all([stopFading(MAIN_WINDOW, 'Coloryard'), stopFading(OTHER_WINDOW, TITLE)]);
  return main;
}

export function createEyedropper(app, {
  idleMs = IDLE_MS, hideDelayMs = HIDE_DELAY_MS, fadeDelayMs = FADE_DELAY_MS,
  windows = isWindows(), hidesAtOnce = stopFadingBoth,
} = {}) {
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
    const hideLens = () => { if (page) app.window(WINDOW).hide({ app: false }); };
    // Windows gives the foreground to another program as soon as the magnifier hides,
    // and then does not let the main window take it back. So there, the main one first.
    if (windows) { app.show(); hideLens(); } else { hideLens(); app.show(); }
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
        page: 'eyedropper.html', title: TITLE, size: '800x600', show: false,
        // Windows 11 would round the corners of a window that is not maximized.
        chrome: { frame: false, menu: false, transparent: true, ...(windows && { squareCorners: true }) },
      });
    }
    if (!current) closeWhenIdle();
  }

  function coverScreen({ screen, region }) {
    const lens = app.window(WINDOW);
    if (!windows) return lens.setFullscreen(true, { screen: screen.id });
    // There tinyjs only maximizes this window, which leaves the taskbar out.
    // Position first: moving to a monitor with another scale changes the size.
    lens.setPosition(0, 0, { screen: screen.id, units: 'px' });
    lens.setSize(region.width, region.height, { units: 'px' });
    lens.setLevel('overlay');
  }

  async function freeze(pick) {
    await prepare();
    await page.promise;
    if (pick !== current) return; // too late: it has already failed
    const fades = windows && !await hidesAtOnce();
    if (pick !== current) return;
    app.hide({ app: false });
    await sleep(fades ? fadeDelayMs : hideDelayMs);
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
      coverScreen(current);
      app.window(WINDOW).show();
      return true;
    },
    async pointer() {
      return current && pixelInRegion(await app.mousePosition(), current.screen, current.region);
    },
    done: (result) => finish(result),
  };
}
