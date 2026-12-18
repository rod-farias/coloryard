"""Show a 256x256 patch of known random colors at (100, 100) and save its values."""
import json, random, sys
import gi
gi.require_version("Gdk", "3.0")
gi.require_version("Gtk", "3.0")
from gi.repository import Gdk, GdkPixbuf, GLib, Gtk

SIZE = 256
data = random.Random(7).randbytes(SIZE * SIZE * 3)
with open(sys.argv[1], "w") as f:
    json.dump(["#" + data[i:i + 3].hex() for i in range(0, len(data), 3)], f)
pixbuf = GdkPixbuf.Pixbuf.new_from_bytes(
    GLib.Bytes.new(data), GdkPixbuf.Colorspace.RGB, False, 8, SIZE, SIZE, SIZE * 3)
window = Gtk.Window(type=Gtk.WindowType.POPUP)
window.add(Gtk.Image.new_from_pixbuf(pixbuf))
window.move(100, 100)
window.show_all()
GLib.timeout_add_seconds(30, Gtk.main_quit)
Gtk.main()
