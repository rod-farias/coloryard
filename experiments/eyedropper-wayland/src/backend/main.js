// Wayland: the screenshot comes from the desktop portal, over D-Bus.
import { Bus } from './dbus.js';
import { hasPermission, portalScreenshot, portalVersion, registerApp } from './portal.js';
const APP_ID = 'cl.ffr.coloryard.experiment.eyedropper-wayland'; // same as tinyjs.json
const HIDE_DELAY_MS = 200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const autotest = !!tjs.env.COLORYARD_AUTOTEST; // open by itself and quit
const run = { timings: {} };
let t0 = 0, opening = 0, busy = false, permitted = false;
const mark = (name) => { run.timings[name] = Date.now() - t0; };

// Delete only a PNG created by this very request.
async function discard(path, since) {
  const info = await tjs.stat(path);
  if (path.endsWith('.png') && info.mtim.getTime() >= since - 2000) await tjs.remove(path);
  else console.log('left in place, not recognized as our capture: ' + path);
}

// No image data is saved: only numbers and settings.
async function save(app, extra) {
  const { env } = tjs;
  const result = {
    opening, ...run, ...extra,
    session: env.XDG_SESSION_TYPE, desktop: env.XDG_CURRENT_DESKTOP,
    screens: (await app.screens()).map(({ width, height, scale, pixels }) => ({ width, height, scale, pixels })),
  };
  await tjs.makeDir('out', { recursive: true });
  await tjs.writeFile(`out/result-${opening}.json`, JSON.stringify(result, null, 2));
}

function closeOverlay(app) {
  app.window('overlay').hide({ app: false });
  app.show();
  busy = false;
}

async function start(app) {
  if (busy) return;
  busy = true; opening++;
  run.timings = {}; run.error = null;
  t0 = Date.now();
  let bus;
  try {
    bus = await Bus.session();
    // Older portals lack the registry; carry on and record why.
    run.registered = await registerApp(bus, APP_ID).then(() => true, String);
    run.portalVersion = await portalVersion(bus);
    // GNOME can only show its permission dialog over a focused window, so the
    // first request happens before hiding ours; that image is dropped. Not when the
    // permission is there: GNOME would flash twice, and Plasma leaves a bouncing icon
    // for 5 s after each screenshot, which would appear in the next one.
    run.firstRequestMs = null;
    run.remembered = await hasPermission(bus, APP_ID);
    if (!permitted && !run.remembered) {
      const asked = Date.now();
      await discard(await portalScreenshot(bus), asked);
      run.firstRequestMs = Date.now() - asked; // long if a dialog had to be answered
      permitted = true;
    }
    app.hide({ app: false });
    await sleep(HIDE_DELAY_MS);
    mark('portalReady');
    run.path = await portalScreenshot(bus);
    mark('captured');
    const grant = await app.files.grant('overlay', run.path, { kind: 'file' });
    app.push('freeze', { grant });
  } catch (e) {
    permitted = false;
    run.error = String(e);
    console.log(run.error);
    await save(app);
    closeOverlay(app);
    app.push('failed', { message: run.error });
    if (autotest) app.quit();
  } finally { bus?.close(); }
}

export const api = {
  start: (_, app) => start(app),
  async overlayReady(_, app) {
    mark('imageReady');
    await discard(run.path, t0);
    app.window('overlay').setFullscreen(true);
    app.window('overlay').show();
  },
  async overlayVisible(info, app) {
    mark('visible');
    // Plasma removes its bouncing icon when a visible window asks for the focus.
    app.window('overlay').show();
    run.view = info;
    await save(app);
    app.push('timings', run.timings);
    if (!autotest) return;
    // Second opening in the same run: does the portal ask again?
    await sleep(3000);
    if (opening === 1) { closeOverlay(app); await sleep(800); start(app); } else app.quit();
  },
  async lensVisible({ afterMs }, app) { run.lensAfterMs = afterMs; await save(app); },
  async pick({ hex, frames }, app) {
    closeOverlay(app);
    await app.clipboard.write({ text: hex });
    await save(app, { picked: hex, frames });
    app.push('picked', { hex });
  },
  async cancel({ message } = {}, app) {
    closeOverlay(app);
    if (!message) return;
    run.error = message;
    console.log(message);
    await save(app);
    app.push('failed', { message });
    if (autotest) app.quit();
  },
};

export function init(app) {
  app.win.open('overlay', {
    page: 'overlay.html', title: 'Eyedropper overlay',
    size: '800x600', chrome: { frame: false, menu: false, transparent: true }, show: false,
  });
  app.win.open('pattern', { page: 'pattern.html', title: 'Known colors', size: '300x300' });
  if (autotest) setTimeout(() => start(app), 2500);
}
