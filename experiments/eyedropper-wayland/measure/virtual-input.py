"""Virtual keyboard and pointer, only for the isolated session of headless-gnome.sh."""
import os, time
import dbus
assert os.environ["WAYLAND_DISPLAY"] == "coloryard-test", "never run this in a real session"
NAME, IFACE = "org.gnome.Mutter.RemoteDesktop", "org.gnome.Mutter.RemoteDesktop"
bus = dbus.SessionBus()
path = dbus.Interface(bus.get_object(NAME, "/org/gnome/Mutter/RemoteDesktop"), IFACE).CreateSession()
session = dbus.Interface(bus.get_object(NAME, path), IFACE + ".Session")
session.Start()
def key(sym):
    session.NotifyKeyboardKeysym(dbus.UInt32(sym), True); session.NotifyKeyboardKeysym(dbus.UInt32(sym), False)
def dialog():
    try:
        store = dbus.Interface(bus.get_object("org.freedesktop.impl.portal.PermissionStore",
            "/org/freedesktop/impl/portal/PermissionStore"), "org.freedesktop.impl.portal.PermissionStore")
        return {str(k): [str(x) for x in v] for k, v in store.Lookup("screenshot", "screenshot")[0].items()}
    except dbus.DBusException as e:
        return e.get_dbus_name().split(".")[-1]
key(0xFF1B)  # leave the overview GNOME starts in
print("permission before:", dialog())
start = time.time(); step = 0; last = 0; granted = False
while time.time() - start < 40:
    try:
        session.NotifyPointerMotionRelative(6.0 if step % 200 < 100 else -6.0, 2.0 if step % 200 < 100 else -2.0)
        # Answer the permission dialog: Tab reaches "Allow", Enter presses it.
        if not granted and time.time() - start > 10.5 and time.time() - last > 1.5:
            if isinstance(state := dialog(), dict):
                granted = True; print(f"permission stored: {state}")
            else:
                last = time.time(); key(0xFF09); time.sleep(.1); key(0xFF0D)
    except dbus.DBusException: break
    step += 1; time.sleep(.016)
