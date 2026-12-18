// Flow: hide main window -> capture -> overlay loads the image -> show overlay.
const HIDE_DELAY_MS = 200; // let the compositor finish hiding our window
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const autotest = tjs.env.COLORYARD_AUTOTEST; // path of the result file
let t0 = 0;
let timings = {};
let shot = null;
let busy = false;
const mark = (name) => { timings[name] = Date.now() - t0; };

async function discardShot() {
  if (!shot) return;
  const path = shot.path;
  shot = null;
  try { await tjs.remove(path); } catch (e) { console.log('cleanup failed: ' + e); }
}

function closeOverlay(app) {
  // Hide first, and stay fullscreen, so the next opening has no transition.
  app.window('overlay').hide({ app: false });
  app.show();
  busy = false;
}

async function start(app) {
  if (busy) return;
  busy = true;
  t0 = Date.now();
  timings = {};
  try {
    app.hide({ app: false });
    await sleep(HIDE_DELAY_MS);
    mark('hidden');
    shot = await app.captureScreen();
    mark('captured');
    // Read access to this one file only, instead of opening a whole folder.
    const grant = await app.files.grant('overlay', shot.path, { kind: 'file' });
    app.push('freeze', { grant });
  } catch (e) {
    busy = false;
    app.show();
    app.push('failed', { message: String(e) });
  }
}

export const api = {
  start: (_, app) => start(app),
  async overlayReady(_, app) {
    mark('imageReady');
    await discardShot();
    // Fullscreen first: showing a normal window and then growing it flickers.
    app.window('overlay').setFullscreen(true);
    app.window('overlay').show();
  },
  overlayVisible(info, app) {
    mark('visible');
    app.push('timings', { ...timings, ...info });
  },
  async pick({ hex }, app) {
    closeOverlay(app);
    await app.clipboard.write({ text: hex });
    app.push('picked', { hex });
  },
  async cancel({ message } = {}, app) {
    await discardShot();
    closeOverlay(app);
    if (!message) return;
    console.log(message);
    if (autotest) app.quit();
    app.push('failed', { message });
  },
  pointer: (_, app) => app.mousePosition(),
  autotestRequested: () => !!autotest,
  async finishAutotest(result, app) {
    await tjs.writeFile(autotest, JSON.stringify({ ...result, timings }));
    app.quit();
  },
};

export function init(app) {
  app.win.open('overlay', {
    page: 'overlay.html', title: 'Eyedropper overlay',
    size: '800x600', chrome: { frame: false, menu: false, transparent: true }, show: false,
  });
  if (autotest) setTimeout(() => start(app), 1500);
}
