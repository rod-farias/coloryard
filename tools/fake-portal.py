#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Stands in for the desktop portal of Wayland inside tools/offscreen.sh, to use the app
# through it without a Wayland session. It is not a replacement for trying a real one.
#
#   tools/fake-portal.py LOG [yes|no|ask|refuse]
#
# yes and no: the permission that the desktop remembers. ask: it remembers none and the
# person accepts. refuse: it remembers none and the person only accepts the second time.
#
# In the scenario, before open_app, so that the app takes the session for Wayland:
#   export XDG_SESSION_TYPE=wayland WAYLAND_DISPLAY=none
#
# Needs: python3-dbus python3-gi imagemagick
import os, subprocess, sys
import dbus, dbus.lowlevel, dbus.service
from dbus.mainloop.glib import DBusGMainLoop
from gi.repository import GLib

log = open(sys.argv[1], 'a', buffering=1)
mode = sys.argv[2] if len(sys.argv) > 2 else 'yes'
remembered = mode if mode in ('yes', 'no') else None
shots = 0
DBusGMainLoop(set_as_default=True)
bus = dbus.SessionBus()
names = [dbus.service.BusName(name, bus) for name in
         ('org.freedesktop.portal.Desktop', 'org.freedesktop.impl.portal.PermissionStore')]


def respond(sender, path, code, results):
    """Like the real portal, only to the app that asked."""
    message = dbus.lowlevel.SignalMessage(path, 'org.freedesktop.portal.Request', 'Response')
    message.set_destination(sender)
    message.append(dbus.UInt32(code), dbus.Dictionary(results, signature='sv'), signature='ua{sv}')
    bus.send_message(message)


class Portal(dbus.service.Object):
    @dbus.service.method('org.freedesktop.host.portal.Registry', in_signature='sa{sv}')
    def Register(self, app, options):
        log.write(f'register {app}\n')

    @dbus.service.method('org.freedesktop.DBus.Properties', in_signature='ss', out_signature='v')
    def Get(self, interface, name):
        return dbus.UInt32(2)

    @dbus.service.method('org.freedesktop.portal.Screenshot', in_signature='sa{sv}', out_signature='o', sender_keyword='sender')
    def Screenshot(self, parent, options, sender):
        path = f"/org/freedesktop/portal/desktop/request/{sender[1:].replace('.', '_')}/{options['handle_token']}"
        GLib.timeout_add(100, self.answer, sender, path)
        return dbus.ObjectPath(path)

    def answer(self, sender, path):
        global remembered, shots
        if remembered is None:
            remembered = 'no' if mode == 'refuse' else 'yes'
        if remembered == 'no':
            log.write('refused\n')
            respond(sender, path, 1, {})
            return False
        shots += 1
        file = os.path.join(os.environ['HOME'], f'Screenshot {shots}.png')
        subprocess.run(['import', '-window', 'root', file], check=True)
        log.write(f'shot {shots}\n')
        respond(sender, path, 0, {'uri': GLib.filename_to_uri(file, None)})
        return False


class Store(dbus.service.Object):
    @dbus.service.method('org.freedesktop.impl.portal.PermissionStore', in_signature='sss', out_signature='as')
    def GetPermission(self, table, entry, app):
        if remembered is None:
            raise dbus.DBusException('not found', name='org.freedesktop.portal.Error.NotFound')
        return [remembered]

    @dbus.service.method('org.freedesktop.impl.portal.PermissionStore', in_signature='sss')
    def DeletePermission(self, table, entry, app):
        global remembered, mode
        log.write(f'forget {table} {entry} {app}\n')
        remembered, mode = None, 'ask'


Portal(bus, '/org/freedesktop/portal/desktop')
Store(bus, '/org/freedesktop/impl/portal/PermissionStore')
log.write('ready\n')
GLib.MainLoop().run()
