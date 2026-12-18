"""Open, cancel and reopen the overlay. A white window exists only during the first capture.

White pixels during the second opening would mean that the old capture is flashing.
"""
import os, subprocess, time
import numpy as np

W, H, FPS = 480, 270, 60
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITLE = "Coloryard eyedropper experiment"
xdo = lambda *a: subprocess.run(["xdotool", *map(str, a)], capture_output=True, text=True).stdout.strip()

def click_pick():
    win = xdo("search", "--onlyvisible", "--name", f"^{TITLE}$").splitlines()[-1]
    xdo("windowactivate", "--sync", win, "mousemove", "--window", win, 80, 42)
    time.sleep(.3)
    under = dict(l.split("=") for l in xdo("getmouselocation", "--shell").splitlines())["WINDOW"]
    assert xdo("getwindowname", under) == TITLE, "button is covered"
    xdo("click", 1)
    time.sleep(2)
    assert xdo("getactivewindow", "getwindowname") == "Eyedropper overlay", "overlay did not open"

def white(seconds):
    raw = subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-f", "x11grab", "-draw_mouse", "0", "-framerate", str(FPS),
         "-i", os.environ["DISPLAY"], "-t", str(seconds), "-vf", f"scale={W}:{H}:flags=area",
         "-f", "rawvideo", "-pix_fmt", "gray", "-"], stdout=subprocess.PIPE)
    return raw

WINDOW = """
import gi; gi.require_version('Gtk','3.0'); gi.require_version('Gdk','3.0')
from gi.repository import Gtk, Gdk
w=Gtk.Window(title='white'); w.set_decorated(False); w.set_default_size(1400,800)
w.override_background_color(Gtk.StateFlags.NORMAL, Gdk.RGBA(1,1,1,1)); w.show_all(); Gtk.main()
"""
where = dict(l.split("=") for l in xdo("getmouselocation", "--shell").splitlines())
whitewin = subprocess.Popen(["python3", "-W", "ignore", "-c", WINDOW])
time.sleep(1)
app = subprocess.Popen(["timeout", "30", "tinyjs", "dev"], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(4)
    click_pick()
    share = lambda f: (f >= 235).mean(axis=(1, 2)) * 100
    grab = lambda r: np.frombuffer(r.stdout, np.uint8).reshape(-1, H, W)
    print(f"first opening, white window captured: {share(grab(white(.3))).max():.0f}% white")
    xdo("key", "Escape"); time.sleep(1)
    whitewin.terminate(); time.sleep(1)
    print(f"white window closed: {share(grab(white(.3))).max():.0f}% white")
    import threading
    out = []
    t = threading.Thread(target=lambda: out.append(white(4))); t.start(); time.sleep(.7)
    click_pick(); t.join()
    print(f"second opening, worst frame: {share(grab(out[0])).max():.0f}% white")
    xdo("key", "Escape"); time.sleep(.5)
finally:
    whitewin.terminate(); app.terminate()
    xdo("mousemove", where["X"], where["Y"])
