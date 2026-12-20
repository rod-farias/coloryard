import { Bus } from './dbus.js';
const DEST = 'org.freedesktop.portal.Desktop', PATH = '/org/freedesktop/portal/desktop';
const SCREENSHOT = 'org.freedesktop.portal.Screenshot';
const PERMISSION_TIMEOUT_MS = 60000; // the user may have to answer a dialog

// Claim our own identity. Otherwise the portal takes the one of the program that
// launched us (a terminal, an editor) and GNOME rejects the permission dialog.
// Needs <appId>.desktop installed, and must be the first portal call on the bus.
export function registerApp(bus, appId) {
  return bus.call(DEST, PATH, 'org.freedesktop.host.portal.Registry', 'Register', 'sa{sv}',
    (w) => { w.string(appId); w.array([], () => {}); });
}

export async function portalVersion(bus) {
  return (await bus.call(DEST, PATH, 'org.freedesktop.DBus.Properties', 'Get', 'ss',
    (w) => { w.string(SCREENSHOT); w.string('version'); }))[0];
}

// Whether the desktop already remembers that the user allowed it. Asking does not
// open any dialog. Any doubt counts as a no.
export async function hasPermission(bus, appId) {
  try {
    const [answer] = await bus.call('org.freedesktop.impl.portal.PermissionStore', '/org/freedesktop/impl/portal/PermissionStore',
      'org.freedesktop.impl.portal.PermissionStore', 'GetPermission', 'sss',
      (w) => { w.string('screenshot'); w.string('screenshot'); w.string(appId); });
    return answer.includes('yes');
  } catch { return false; }
}

// Returns the path of a PNG that the portal created for us. The caller deletes it.
export async function portalScreenshot(bus) {
  const responses = new Map(); let wanted = null, done, timer;
  const answered = new Promise((resolve, reject) => {
    done = resolve;
    timer = setTimeout(() => reject(new Error('the portal did not answer in time')), PERMISSION_TIMEOUT_MS);
  });
  const off = bus.onSignal(({ path, member, args }) => {
    if (member !== 'Response') return;
    if (path === wanted) done(args); else responses.set(path, args); // may precede the reply
  });
  try {
    const token = 'coloryard' + Math.random().toString(36).slice(2);
    [wanted] = await bus.call(DEST, PATH, SCREENSHOT, 'Screenshot', 'sa{sv}', (w) => {
      w.string('');
      w.array([['handle_token', 's', token], ['interactive', 'b', false]],
        ([key, type, value]) => { w.string(key); w.variant(type, value); });
    });
    if (responses.has(wanted)) done(responses.get(wanted));
    const [code, results] = await answered;
    if (code !== 0) throw Object.assign(new Error(code === 1 ? 'the user denied the screenshot' : `portal response ${code}`), { code });
    if (!results.uri?.startsWith('file:///')) throw new Error('unexpected portal URI: ' + results.uri);
    return decodeURIComponent(results.uri.slice('file://'.length));
  } finally { clearTimeout(timer); off(); }
}
