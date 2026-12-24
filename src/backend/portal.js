// SPDX-License-Identifier: GPL-3.0-or-later
//
// Screenshots on Wayland, where only the desktop portal may take them. The desktop asks
// the person for permission the first time, and remembers the answer.
import { Bus } from './dbus.js';

const APP_ID = 'cl.ffr.coloryard'; // the same as in tinyjs.json
const DESKTOP = ['org.freedesktop.portal.Desktop', '/org/freedesktop/portal/desktop'];
const STORE = ['org.freedesktop.impl.portal.PermissionStore', '/org/freedesktop/impl/portal/PermissionStore'];
const SCREENSHOT = 'org.freedesktop.portal.Screenshot';
const ANSWER_TIMEOUT_MS = 120000; // the person may have to answer a dialog

export const isWayland = (env = tjs.env ?? {}, platform = navigator.platform) => /linux/i.test(platform)
  && env.GDK_BACKEND !== 'x11' && !!env.WAYLAND_DISPLAY
  && (env.GDK_BACKEND === 'wayland' || env.XDG_SESSION_TYPE === 'wayland');

// The person, or the desktop in their name, said no.
export class Denied extends Error {}

// Otherwise the portal takes us for the program that launched us, such as a terminal, and
// GNOME does not show the dialog. It must be the first call to the portal, and the app
// must be in the applications menu. Old portals do not have it: go on without it.
async function register(bus) {
  try {
    await bus.call(...DESKTOP, 'org.freedesktop.host.portal.Registry', 'Register', 'sa{sv}',
      (w) => { w.string(APP_ID); w.array([], () => {}); });
  } catch (error) { console.error('The portal did not register Coloryard:', error); }
}

// 'yes', 'no', or null if the person has not been asked. It opens no dialog.
async function rememberedAnswer(bus) {
  try {
    const [answer] = await bus.call(...STORE, STORE[0], 'GetPermission', 'sss',
      (w) => { for (const text of ['screenshot', 'screenshot', APP_ID]) w.string(text); });
    return answer.find((word) => word === 'yes' || word === 'no') ?? null;
  } catch { return null; }
}

// Resolves to the path of a new PNG.
async function screenshot(bus) {
  const responses = new Map();
  let wanted = null, timer;
  const { promise: answered, resolve, reject } = Promise.withResolvers();
  const off = bus.onSignal(({ path, member, args }) => {
    if (member !== 'Response') return;
    if (path === wanted) resolve(args); else responses.set(path, args); // it may come before the reply
  });
  try {
    timer = setTimeout(() => reject(new Error('The portal did not answer in time')), ANSWER_TIMEOUT_MS);
    const token = 'coloryard' + Math.random().toString(36).slice(2);
    [wanted] = await bus.call(...DESKTOP, SCREENSHOT, 'Screenshot', 'sa{sv}', (w) => {
      w.string('');
      w.array([['handle_token', 's', token], ['interactive', 'b', false]],
        ([key, type, value]) => { w.string(key); w.variant(type, value); });
    });
    if (responses.has(wanted)) resolve(responses.get(wanted));
    const [code, results] = await answered;
    if (code === 1) throw new Denied('The person denied the screenshot');
    if (code !== 0) throw new Error(`The portal answered ${code}`);
    if (!results.uri?.startsWith('file:///')) throw new Error('Unexpected address from the portal: ' + results.uri);
    return decodeURIComponent(results.uri.slice('file://'.length));
  } finally {
    clearTimeout(timer);
    off();
  }
}

// The same, but tells a no from a failure. When the person has just said no, the portal may
// answer with the code of a failure, as in Plasma, but the desktop already remembers the no.
async function askedScreenshot(bus) {
  try { return await screenshot(bus); } catch (error) {
    if (!(error instanceof Denied) && await rememberedAnswer(bus) === 'no') throw new Denied(String(error));
    throw error;
  }
}

// Deletes a screenshot, but only if it is a PNG made since then: the portal leaves them
// in the folder of pictures of the person.
export async function discard(path, since) {
  const { mtim } = await tjs.stat(path);
  if (path.endsWith('.png') && mtim.getTime() >= since - 2000) await tjs.remove(path);
  else console.error('Left in place, because it does not look like our screenshot: ' + path);
}

export function createPortal({ connect = () => Bus.session(), desktop = tjs.env?.XDG_CURRENT_DESKTOP ?? '' } = {}) {
  const plasma = desktop.split(':').includes('KDE');
  return {
    plasma,
    async available() {
      let bus;
      try {
        bus = await connect();
        await bus.call(...DESKTOP, 'org.freedesktop.DBus.Properties', 'Get', 'ss',
          (w) => { w.string(SCREENSHOT); w.string('version'); });
        return true;
      } catch { return false; } finally { bus?.close(); }
    },
    // Makes the desktop ask again after a no. Only for when the person wants it: GNOME
    // has no place in its settings to change that answer.
    async forgetNo() {
      const bus = await connect();
      try {
        if (await rememberedAnswer(bus) !== 'no') return;
        await bus.call(...STORE, STORE[0], 'DeletePermission', 'sss',
          (w) => { for (const text of ['screenshot', 'screenshot', APP_ID]) w.string(text); });
      } finally { bus.close(); }
    },
    // `hide` puts our window away. Resolves to { path, since }.
    async capture(hide) {
      const bus = await connect();
      try {
        await register(bus);
        const answer = await rememberedAnswer(bus);
        if (answer === 'no') throw new Denied('The desktop remembers a no');
        // GNOME only asks over a focused window, so ask with ours in view, and drop that
        // image. Never two in a row without need: GNOME flashes the screen at each one,
        // and in Plasma an icon bounces after it, which would appear in the next one.
        if (!answer && !plasma) {
          const asked = Date.now();
          await discard(await askedScreenshot(bus), asked);
        }
        await hide();
        const since = Date.now();
        return { path: await askedScreenshot(bus), since };
      } finally { bus.close(); }
    },
  };
}
