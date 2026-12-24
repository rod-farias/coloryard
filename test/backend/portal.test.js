// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPortal, Denied, isWayland } from '../../src/backend/portal.js';

// A stand-in for the desktop. `remembered` is the stored permission, and `codes` what the
// portal answers to each screenshot: 0 yes, 1 no, 2 another failure.
function setUp({ remembered = null, codes = [0, 0], afterNo = 'no', desktop = 'ubuntu:GNOME', registry = true } = {}) {
  const log = [];
  let listener, shots = 0;
  globalThis.tjs = {
    stat: async () => ({ mtim: new Date() }),
    remove: async (path) => { log.push('remove ' + path); },
  };
  const bus = {
    onSignal(use) { listener = use; return () => {}; },
    close: () => log.push('close'),
    async call(destination, path, iface, member) {
      if (member === 'Register') { log.push('register'); if (!registry) throw new Error('unknown'); return []; }
      if (member === 'GetPermission') { if (!remembered) throw new Error('not found'); return [[remembered]]; }
      if (member === 'DeletePermission') { log.push('forget'); remembered = null; return []; }
      if (member === 'Screenshot') {
        log.push('shot');
        const code = codes[shots++];
        if (code) remembered = afterNo; else remembered = 'yes';
        const args = [code, code ? {} : { uri: `file:///home/me/Im%C3%A1genes/${shots}.png` }];
        listener({ path: '/request', member: 'Response', args }); // before the reply
        return ['/request'];
      }
      return [2];
    },
  };
  const portal = createPortal({ connect: async () => bus, desktop });
  return { log, forgetNo: () => portal.forgetNo(), capture: () => portal.capture(async () => { log.push('hide'); }) };
}

test('with permission, it takes a single screenshot with our window hidden', async () => {
  const { log, capture } = setUp({ remembered: 'yes' });
  assert.equal((await capture()).path, '/home/me/Imágenes/1.png');
  assert.deepEqual(log, ['register', 'hide', 'shot', 'close']);
});

test('the first time, it asks with our window in view and drops that image', async () => {
  const { log, capture } = setUp();
  assert.equal((await capture()).path, '/home/me/Imágenes/2.png');
  assert.deepEqual(log, ['register', 'shot', 'remove /home/me/Imágenes/1.png', 'hide', 'shot', 'close']);
});

test('in Plasma, a single screenshot is enough the first time too', async () => {
  const { log, capture } = setUp({ desktop: 'KDE' });
  await capture();
  assert.deepEqual(log, ['register', 'hide', 'shot', 'close']);
});

test('a no is told apart from a failure, now or remembered', async () => {
  await assert.rejects(setUp({ codes: [1] }).capture(), Denied);
  await assert.rejects(setUp({ codes: [2] }).capture(), Denied); // a failure that left a no
  await assert.rejects(setUp({ codes: [2], afterNo: null }).capture(), (error) => !(error instanceof Denied));
  const { log, capture } = setUp({ remembered: 'no' });
  await assert.rejects(capture(), Denied);
  assert.deepEqual(log, ['register', 'close']);
});

test('in Plasma, a no the first time is told apart from a failure too', async () => {
  const { log, capture } = setUp({ desktop: 'KDE', codes: [2] }); // Plasma answers 2 to a no
  await assert.rejects(capture(), Denied);
  assert.deepEqual(log, ['register', 'hide', 'shot', 'close']);
  await assert.rejects(setUp({ desktop: 'KDE', codes: [2], afterNo: null }).capture(), (error) => !(error instanceof Denied));
});

test('the person can ask to be asked again after a no, and a yes is never forgotten', async () => {
  const refused = setUp({ remembered: 'no' });
  await refused.forgetNo();
  await refused.capture();
  assert.deepEqual(refused.log.slice(0, 4), ['forget', 'close', 'register', 'shot']);
  const allowed = setUp({ remembered: 'yes' });
  await allowed.forgetNo();
  assert.deepEqual(allowed.log, ['close']);
});

test('old portals without a registry work', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setUp({ remembered: 'yes', registry: false }).capture();
});

test('knows when the app runs on Wayland', () => {
  const wayland = { XDG_SESSION_TYPE: 'wayland', WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' };
  assert.equal(isWayland(wayland, 'Linux x86_64'), true);
  assert.equal(isWayland({ ...wayland, GDK_BACKEND: 'x11' }, 'Linux x86_64'), false);
  assert.equal(isWayland({ XDG_SESSION_TYPE: 'x11', DISPLAY: ':0' }, 'Linux x86_64'), false);
  assert.equal(isWayland({ OS: 'Windows_NT' }, 'Win32'), false);
});
