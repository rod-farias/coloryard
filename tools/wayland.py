# SPDX-License-Identifier: GPL-3.0-or-later
"""Uses the app inside the invisible session of tools/wayland.sh.

    from wayland import *
    app = App()
    app.click(250, 420)            # pixels of the page at 100 %, at any scale
    app.shot('proposal')           # dist/wayland/.../proposal.png, only the page

For the eyedropper:

    noise()                        # before App(): each pixel of the screen, a color of its own
    app.click(434, 143); answer(True)
    lens(); click(960, 540)        # positions of the screen, also at 100 %
"""
import array, json, os, random, re, socket, struct, subprocess, sys, threading, time

import dbus
from PIL import Image

assert os.environ.get('WAYLAND_DISPLAY') == 'coloryard-test', 'run it with tools/wayland.sh, never in a real session'
KDE = os.environ['DESKTOP'] == 'kde'
OUT, SCALE = os.environ['OUT'], float(os.environ['SCALE'])
LEFT, RIGHT, MIDDLE = 0x110, 0x111, 0x112
KEYS = dict(esc=1, backspace=14, tab=15, enter=28, ctrl=29, shift=42, alt=56, space=57, f4=62, home=102, up=103, pageup=104,
            left=105, right=106, end=107, down=108, pagedown=109, delete=111)
for row, first in ('1234567890-=', 2), ('qwertyuiop', 16), ('asdfghjkl', 30), ('zxcvbnm,./', 44):
    KEYS.update((letter, first + i) for i, letter in enumerate(row))
SHIFTED = {'_': '-', ':': '.', '#': '3'}  # on a US keyboard


def draw_noise():
    import gi
    gi.require_version('Gdk', '3.0')
    gi.require_version('Gtk', '3.0')
    from gi.repository import Gdk, GdkPixbuf, GLib, Gtk
    area = Gdk.Display.get_default().get_monitor(0).get_geometry()
    data = GLib.Bytes.new(random.Random(1).randbytes(area.width * area.height * 3))
    image = GdkPixbuf.Pixbuf.new_from_bytes(data, GdkPixbuf.Colorspace.RGB, False, 8, area.width, area.height, area.width * 3)
    cover = Gtk.Window(title='noise')
    cover.add(Gtk.Image.new_from_pixbuf(image))
    cover.fullscreen()
    cover.show_all()
    Gtk.main()


if sys.argv[1:] == ['--noise']:
    draw_noise()
    sys.exit()
bus = dbus.SessionBus()


def remote(name, path, interface):
    return dbus.Interface(bus.get_object(name, path), interface)


if KDE:
    if SCALE != 1:
        outputs = subprocess.run(['kscreen-doctor', '-o'], capture_output=True, text=True).stdout
        output = re.search(r'Output: \S+ (\S+)', re.sub(r'\x1b\[[0-9;]*m', '', outputs)).group(1)
        subprocess.run(['kscreen-doctor', f'output.{output}.scale.{SCALE}'], capture_output=True)
        time.sleep(1)

    class Wayland:
        """The little of the Wayland protocol that the fake input and the clipboard need."""

        def __init__(self):
            self.socket = socket.socket(socket.AF_UNIX)
            self.socket.connect(os.path.join(os.environ['XDG_RUNTIME_DIR'], os.environ['WAYLAND_DISPLAY']))
            self.last, self.files, self.globals, self.lock = 1, [], {}, threading.Lock()
            self.on = {1: lambda event, body: event == 0 and print('Wayland error:', body)}
            self.registry = self.new()
            self.on[self.registry] = self.found
            self.request(1, 1, struct.pack('<I', self.registry))
            threading.Thread(target=self.listen, daemon=True).start()
            time.sleep(.5)

        def new(self):
            self.last += 1
            return self.last

        def found(self, event, body):
            if event: return
            name, length = struct.unpack_from('<II', body)
            version, = struct.unpack_from('<I', body, 8 + (length + 3) // 4 * 4)
            self.globals[body[8:7 + length].decode()] = name, version

        def request(self, target, code, body=b'', files=()):
            with self.lock:
                socket.send_fds(self.socket, [struct.pack('<II', target, (8 + len(body)) << 16 | code) + body], files)

        def bind(self, interface, newest):
            name, version = self.globals[interface]
            target = self.new()
            self.request(self.registry, 0, struct.pack('<I', name) + text(interface) + struct.pack('<II', min(version, newest), target))
            return target

        def listen(self):
            pending = b''
            while True:
                data, extra, _, _ = self.socket.recvmsg(65536, 4096)
                if not data: return
                for _, _, files in extra:
                    received = array.array('i')
                    received.frombytes(files)
                    self.files += received
                pending += data
                while len(pending) >= 8:
                    source, word = struct.unpack_from('<II', pending)
                    if len(pending) < word >> 16: break
                    body, pending = pending[8:word >> 16], pending[word >> 16:]
                    if source in self.on: self.on[source](word & 0xffff, body)

    def text(value):
        data = value.encode() + b'\0'
        return struct.pack('<I', len(data)) + data + b'\0' * (-len(data) % 4)

    def fixed(*values):
        return b''.join(struct.pack('<i', round(value * 256)) for value in values)

    wayland = Wayland()
    fake = wayland.bind('org_kde_kwin_fake_input', 5)
    wayland.request(fake, 0, text('test') + text('test'))
    clipboards, seat = wayland.bind('ext_data_control_manager_v1', 1), wayland.bind('wl_seat', 1)

    def move(x, y):
        wayland.request(fake, 9, fixed(x, y))
        time.sleep(.03)

    def button(down, which=LEFT):
        wayland.request(fake, 2, struct.pack('<II', which, down))
        time.sleep(.03)

    def wheel(steps):
        """Positive is down."""
        for _ in range(abs(steps)):
            wayland.request(fake, 3, struct.pack('<I', 0) + fixed(15 if steps > 0 else -15))
            time.sleep(.05)

    def key(name, down):
        wayland.request(fake, 10, struct.pack('<II', KEYS[name], down))
        time.sleep(.015)

    def copy(data, kind='text/plain'):
        """Puts text, or bytes of a kind such as image/png, on the clipboard. Only KDE."""
        data = data.encode() if isinstance(data, str) else data
        device, source = wayland.new(), wayland.new()
        wayland.request(clipboards, 1, struct.pack('<II', device, seat))
        wayland.request(clipboards, 0, struct.pack('<I', source))

        def send(event, body):
            if event == 0 and wayland.files:
                file = os.fdopen(wayland.files.pop(0), 'wb')
                threading.Thread(target=lambda: (file.write(data), file.close()), daemon=True).start()
        wayland.on[source] = send
        for each in [kind] + (['text/plain;charset=utf-8', 'UTF8_STRING'] if kind.startswith('text/') else []):
            wayland.request(source, 0, text(each))
        wayland.request(device, 0, struct.pack('<I', source))
        time.sleep(.4)

    def clipboard(kind='text/plain;charset=utf-8'):
        """What another program would paste, as bytes, or None. Only KDE."""
        device, kinds, chosen = wayland.new(), {}, [0]

        def offered(event, body):
            target, = struct.unpack_from('<I', body)
            if event == 0:
                kinds[target] = []
                wayland.on[target] = lambda _, kind: kinds[target].append(kind[4:3 + struct.unpack_from('<I', kind)[0]].decode())
            elif event == 1: chosen[0] = target
        wayland.on[device] = offered
        wayland.request(clipboards, 1, struct.pack('<II', device, seat))
        time.sleep(.3)
        if kind not in kinds.get(chosen[0], []): return None
        reader, writer = os.pipe()
        wayland.request(chosen[0], 0, text(kind), [writer])
        os.close(writer)
        with os.fdopen(reader, 'rb') as file: return file.read()

    def screen(name=None):
        """The whole screen, without the pointer, as an image of Pillow."""
        reader, writer = os.pipe()
        data = []
        thread = threading.Thread(target=lambda: data.append(os.fdopen(reader, 'rb').read()))
        thread.start()
        try:
            made = remote('org.kde.KWin', '/org/kde/KWin/ScreenShot2', 'org.kde.KWin.ScreenShot2').CaptureWorkspace(
                dbus.Dictionary({'native-resolution': True}, signature='sv'), dbus.types.UnixFd(writer))
        finally: os.close(writer)
        thread.join()
        image = Image.frombuffer('RGBA', (int(made['width']), int(made['height'])), data[0], 'raw', 'BGRA', int(made['stride']), 1).convert('RGB')
        if name: image.save(f'{OUT}/{name}.png')
        return image

    def windows():
        """A list of dictionaries: title, x, y, width, height, fullscreen."""
        runner, kwin = remote('org.kde.KWin', '/WindowsRunner', 'org.kde.krunner1'), remote('org.kde.KWin', '/KWin', 'org.kde.KWin')
        # KWin only lists the windows that match a text: these letters are in all of ours.
        ids = {str(match[0]).split('_', 1)[-1] for letter in 'aeio' for match in runner.Match(letter)}
        found = [info for info in map(kwin.getWindowInfo, sorted(ids)) if info]
        return [{'title': str(info['caption']), 'fullscreen': bool(info['fullscreen']),
                 **{side: float(info[side]) for side in ('x', 'y', 'width', 'height')}} for info in found]

else:
    if SCALE != 1:
        displays = remote('org.gnome.Mutter.DisplayConfig', '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig')
        serial, monitors, _, _ = displays.GetCurrentState()
        connector, mode = monitors[0][0][0], monitors[0][1][0]
        nearest = min(mode[5], key=lambda each: abs(each - SCALE))
        if abs(nearest - SCALE) > .01: print(f'GNOME uses a scale of {nearest:.4f}')
        SCALE = float(nearest)
        monitor = dbus.Struct((connector, mode[0], dbus.Dictionary({}, signature='sv')))
        place = dbus.Struct((dbus.Int32(0), dbus.Int32(0), dbus.Double(SCALE), dbus.UInt32(0), dbus.Boolean(True),
                             dbus.Array([monitor], signature='(ssa{sv})')))
        displays.ApplyMonitorsConfig(serial, dbus.UInt32(1), dbus.Array([place], signature='(iiduba(ssa{sv}))'), dbus.Dictionary({}, signature='sv'))
        time.sleep(2)
    REMOTE = 'org.gnome.Mutter.RemoteDesktop'
    control = remote(REMOTE, remote(REMOTE, '/org/gnome/Mutter/RemoteDesktop', REMOTE).CreateSession(), REMOTE + '.Session')
    control.Start()

    def shell(code):
        """The value of a JavaScript expression inside GNOME Shell."""
        done, value = remote('org.gnome.Shell', '/org/gnome/Shell', 'org.gnome.Shell').Eval(code)
        if not done: raise RuntimeError(f'GNOME Shell: {value}')
        return json.loads(value) if value else None

    def move(x, y):
        for _ in range(6):  # relative, until the shell says that the pointer is there
            at_x, at_y = shell('global.get_pointer().slice(0, 2)')
            if abs(at_x - x) < .9 and abs(at_y - y) < .9: return
            control.NotifyPointerMotionRelative(float(x - at_x), float(y - at_y))
            time.sleep(.03)
        print(f'the pointer did not reach {x}, {y}')

    def button(down, which=LEFT):
        control.NotifyPointerButton(dbus.Int32(which), bool(down))
        time.sleep(.03)

    def wheel(steps):
        """Positive is down."""
        for _ in range(abs(steps)):
            control.NotifyPointerAxisDiscrete(dbus.UInt32(0), dbus.Int32(1 if steps > 0 else -1))
            time.sleep(.05)

    def key(name, down):
        control.NotifyKeyboardKeycode(dbus.UInt32(KEYS[name]), bool(down))
        time.sleep(.015)

    def copy(*_): raise NotImplementedError('only in KDE')
    clipboard = copy

    def screen(name=None):
        """The whole screen, without the pointer, as an image of Pillow."""
        file = f'{OUT}/{name}.png' if name else os.path.expanduser('~/screen.png')
        remote('org.gnome.Shell.Screenshot', '/org/gnome/Shell/Screenshot', 'org.gnome.Shell.Screenshot').Screenshot(False, False, file)
        return Image.open(file).convert('RGB')

    def windows():
        """A list of dictionaries: title, x, y, width, height, fullscreen."""
        return shell('''global.get_window_actors().map((actor) => actor.meta_window).filter((each) => !each.minimized).map((each) => {
            const { x, y, width, height } = each.get_frame_rect();
            return { title: each.get_title() ?? '', x, y, width, height, fullscreen: each.is_fullscreen() };
        })''')


def click(x, y, wait=.6, which=LEFT):
    move(x - 2 if x >= 2 else x + 2, y)
    move(x, y)
    button(True, which)
    button(False, which)
    time.sleep(wait)


def drag(x1, y1, x2, y2, wait=.6, steps=30):
    move(x1, y1)
    time.sleep(.1)
    button(True)
    time.sleep(.2)
    for i in range(1, steps + 1): move(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps)
    time.sleep(.3)
    button(False)
    time.sleep(wait)


def keys(combination, wait=.3):
    """Such as keys('ctrl+z')."""
    names = combination.split('+')
    for name in names: key(name, True)
    for name in reversed(names): key(name, False)
    time.sleep(wait)


if not KDE: keys('esc', 1.5)  # GNOME loses the first simulated key, and may start in its overview


def write(value):
    """Letters, digits and the signs of a path."""
    for letter in value:
        plain = SHIFTED.get(letter, letter.lower())
        keys(('shift+' if plain != letter else '') + ('space' if plain == ' ' else plain), .01)
    time.sleep(.3)


def window(title, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        for each in windows():
            if each['title'] == title: return each
        time.sleep(.2)
    raise SystemExit(f'there is no window {title}, only {[each["title"] for each in windows()]}')


def spawn(*command):
    return subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def lens(timeout=10):
    """Waits for the magnifier of the eyedropper; before, it ignores clicks and keys."""
    window('Coloryard eyedropper', timeout)
    end = time.time() + timeout
    while time.time() < end:
        # The background of its texts, #222 in eyedropper.css.
        if {color: count for count, color in screen().getcolors(1 << 24)}.get((34, 34, 34), 0) > 5000: return
        time.sleep(.2)
    raise SystemExit('the magnifier did not show')


def answer(yes):
    """Answers the desktop when it asks for permission to capture. Only in English."""
    if KDE:
        asked = window('Allow Coloryard to Take Screenshots?')
        click(asked['x'] + (305 if yes else 414), asked['y'] + 191, 1.5)
    else:
        time.sleep(1.5)  # not a window, but part of the shell
        width, height = shell('[global.screen_width, global.screen_height]')
        click(width / 2 + (104 if yes else -105), height / 2 + 81, 1.5)


def noise():
    """Covers the screen with random pixels. Returns the image, to compare colors with it."""
    with open(OUT + '/noise.log', 'w') as log: subprocess.Popen([sys.executable, __file__, '--noise'], stdout=log, stderr=log)
    window('noise')
    time.sleep(2)
    image = screen()
    if image.getcolors(1000): raise SystemExit('the noise was not drawn')
    return image


class App:
    def __init__(self):
        self.log = open(OUT + '/app.log', 'w')
        subprocess.Popen(['tinyjs', 'dev'], stdout=self.log, stderr=self.log)
        window('Coloryard', 40)
        for _ in range(40):  # until the window has its size and the page is drawn
            time.sleep(.5)
            # The page opens 720 high; the rest of the window is the title bar.
            self.title = window('Coloryard')['height'] - 720
            if self.title >= 0 and len(self.shot().getcolors(1 << 24)) > 200: break
        else: raise SystemExit('the page was not drawn')
        time.sleep(1)
        # GNOME loses the first simulated click on any window: let it be on the title bar.
        self.click(300, -self.title / 2)

    def at(self, x, y):
        """From the page to the screen."""
        place = window('Coloryard')
        return place['x'] + x, place['y'] + self.title + y

    def click(self, x, y, wait=.6): click(*self.at(x, y), wait)

    def drag(self, x1, y1, x2, y2, wait=.6): drag(*self.at(x1, y1), *self.at(x2, y2), wait)

    def shot(self, name=None):
        time.sleep(.4)
        place = window('Coloryard')
        left, top = self.at(0, 0)
        image = screen().crop([round(side * SCALE) for side in (left, top, place['x'] + place['width'], place['y'] + place['height'])])
        if name: image.save(f'{OUT}/{name}.png')
        return image

    def pixel(self, x, y):
        """The color of the page there, such as '#1f4e9e'."""
        return '#%02x%02x%02x' % self.shot().getpixel((round(x * SCALE), round(y * SCALE)))


if __name__ == '__main__':
    app = App()
    app.shot('1-start')
    app.click(250, 420, 1.5)
    app.shot('2-proposal')
