// SPDX-License-Identifier: GPL-3.0-or-later
//
// Picks colors from a frozen image of the screen:
//   hide the main window -> capture -> the page loads the image -> show it fullscreen
import { createPortal, Denied, discard, isWayland } from './portal.js';
import { pixelInRegion, pngSize, portalRegion, screenRegion } from './screen.js';
import { isWindows, MAIN_WINDOW, OTHER_WINDOW, stopFading } from './windows.js';

const WINDOW = 'eyedropper', TITLE = 'Coloryard eyedropper';
// For the desktop to finish hiding the main window, or it would be in the picture.
// Xfce took between 16 and 33 ms.
const HIDE_DELAY_MS = 80;
// Only if Windows insists on fading the window out: 250 ms was not enough.
const FADE_DELAY_MS = 600;
// If the page cannot show the image by then, give the main window back.
const FREEZE_TIMEOUT_MS = 10000;
// On Wayland the person may have to answer a dialog before.
const PORTAL_TIMEOUT_MS = 250000;
// The window takes about 100 MB, so it closes when nobody has used it for a while.
const IDLE_MS = 60000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Only the main window matters for the screenshot; the magnifier just looks better.
async function stopFadingBoth() {
  const [main] = await Promise.all([stopFading(MAIN_WINDOW, 'Coloryard'), stopFading(OTHER_WINDOW, TITLE)]);
  return main;
}

async function readStart(path) {
  const file = await tjs.open(path, 'r');
  try {
    const bytes = new Uint8Array(24);
    await file.read(bytes, 0);
    return bytes;
  } finally { await file.close(); }
}

export function createEyedropper(app, {
  idleMs = IDLE_MS, hideDelayMs = HIDE_DELAY_MS, fadeDelayMs = FADE_DELAY_MS,
  windows = isWindows(), hidesAtOnce = stopFadingBoth,
  wayland = isWayland(), portal = wayland ? createPortal() : null,
} = {}) {
  let page = null; // the open window, as a promise that resolves when it has loaded
  let closing = null; // while it closes, a promise that resolves when it has closed
  let idleTimer;
  let current = null; // the pick in progress: { max, resolve, reject, timer, shot, screen, region }

  // Screenshots may show private things: they are deleted as soon as they are read.
  async function discardShot(pick) {
    const { shot } = pick;
    pick.shot = null;
    if (shot) await (wayland ? discard(shot.path, shot.since) : tjs.remove(shot.path)).catch((error) => console.error('Could not delete the screenshot:', error));
  }

  async function finish({ hexes = null, error = null, denied = false }) {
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
    if (error) pick.reject(new Error(error)); else pick.resolve(denied ? 'denied' : hexes);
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
        // Windows 11 would round the corners of a window that is not maximized, and tinyjs
        // would put there the buttons to minimize, maximize and close, over the image.
        chrome: { frame: false, menu: false, transparent: true, ...(windows && { squareCorners: true, windowControls: false }) },
      });
    }
    if (!current) closeWhenIdle();
  }

  function coverScreen({ screen, region, onlyScreen }) {
    const lens = app.window(WINDOW);
    if (onlyScreen) return lens.setFullscreen(true);
    if (!windows) return lens.setFullscreen(true, { screen: screen.id });
    // There tinyjs only maximizes this window, which leaves the taskbar out.
    // Position first: moving to a monitor with another scale changes the size.
    lens.setPosition(0, 0, { screen: screen.id, units: 'px' });
    lens.setSize(region.width, region.height, { units: 'px' });
    lens.setLevel('overlay');
  }

  function failAfter(pick, ms) {
    clearTimeout(pick.timer);
    pick.timer = setTimeout(() => finish({ error: 'The eyedropper took too long' }), ms);
  }

  async function capture(pick) {
    const fades = windows && !await hidesAtOnce();
    if (pick !== current) return;
    app.hide({ app: false });
    await sleep(fades ? fadeDelayMs : hideDelayMs);
    pick.screen = (await app.mousePosition()).screen;
    pick.shot = await app.captureScreen(pick.screen.id);
    pick.region = screenRegion(pick.shot, pick.screen);
  }

  // The monitor where the app is, asked before it hides, or undefined. `screenId` is not in
  // the documentation of tinyjs, so it may be missing in another version.
  async function appScreenId() {
    try { return (await app.window('main').getState()).screenId; } catch (error) {
      console.error('Could not tell the monitor of the app:', error);
    }
  }

  async function captureWithPortal(pick) {
    failAfter(pick, PORTAL_TIMEOUT_MS);
    const screenId = await appScreenId();
    pick.shot = await portal.capture(async () => {
      if (pick !== current) throw new Error('Cancelled');
      app.hide({ app: false });
      await sleep(hideDelayMs);
    });
    if (pick !== current) return;
    failAfter(pick, FREEZE_TIMEOUT_MS);
    const screens = await app.screens();
    // Wayland does not tell where the pointer is, so it uses the monitor of the app. Nor does
    // it always tell which one is the main one.
    pick.screen = screens.find((screen) => screen.id === screenId) ?? screens.find((screen) => screen.primary) ?? screens[0];
    pick.onlyScreen = screens.length === 1;
    pick.region = portalRegion(pngSize(await readStart(pick.shot.path)), screens, pick.screen);
  }

  async function freeze(pick) {
    await prepare();
    await page.promise;
    if (pick !== current) return; // too late: it has already failed
    await (wayland ? captureWithPortal(pick) : capture(pick));
    if (pick !== current) return discardShot(pick);
    // Access to this one file, instead of to the whole folder.
    const grant = await app.files.grant(WINDOW, pick.shot.path, { kind: 'file' });
    // Only on X11, the one place where WebKit enlarges the page by itself; see freeze()
    // in the eyedropper page.
    const scale = windows || wayland ? undefined : pick.screen.scale;
    app.window(WINDOW).push('freeze', { grant, region: pick.region, viewWidth: pick.screen.width, scale, max: pick.max });
  }

  return {
    // Whether this desktop needs, and has, the portal. Elsewhere tinyjs knows.
    canUsePortal: async () => wayland && portal.available(),
    forgetNo: async () => portal?.forgetNo(),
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
        failAfter(pick, FREEZE_TIMEOUT_MS);
        freeze(pick).catch((error) => {
          if (pick !== current) return discardShot(pick);
          return finish(error instanceof Denied ? { denied: true } : { error: String(error) });
        });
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
    // Null where the system does not tell.
    async pointer() {
      if (wayland) {
        // Plasma takes its bouncing icon away when a visible window asks for the focus.
        if (current && portal.plasma) app.window(WINDOW).show();
        return null;
      }
      return current && pixelInRegion(await app.mousePosition(), current.screen, current.region);
    },
    done: (result) => finish(result),
  };
}
