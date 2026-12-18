#!/bin/bash
# Run the experiment in an invisible GNOME Wayland session with its own home,
# runtime folder and D-Bus, so the real session and settings are not touched.
# usage: headless-gnome.sh [WIDTHxHEIGHT]
export APP=$(cd "$(dirname "$0")/.." && pwd) MONITOR=${1:-1920x1080}
export BOX=$(mktemp -d); mkdir -m 700 "$BOX/run"; mkdir "$BOX/bin"; mkdir -p "$BOX/home/.local/share/applications"
ln -s "$(readlink -f "$(command -v tinyjs)")" "$BOX/bin/tinyjs"
inner='
 dbus-update-activation-environment --all 2>/dev/null
 gnome-shell --headless --no-x11 --wayland-display=coloryard-test --virtual-monitor "$MONITOR" >"$BOX/shell.log" 2>&1 & shell=$!
 for _ in $(seq 100); do [ -S "$XDG_RUNTIME_DIR/coloryard-test" ] && break; sleep .1; done
 sleep 3
 cd "$APP" && { python3 measure/virtual-input.py & COLORYARD_AUTOTEST=1 timeout 30 ./run.sh; echo "app exit: $?"; wait %2; }
 echo "images left behind:"; find "$HOME" -name "*.png" | sed "s|$HOME|~|"
 kill $shell; sleep 1
'
# systemd-run leaves the caller's identity behind: inside a Snap editor the portal
# would otherwise treat us as that Snap. It also ends every process at the end.
systemd-run --user --quiet --pipe --wait --collect --property=RuntimeMaxSec=58 -- env -i PATH="$BOX/bin:/usr/bin:/bin" HOME="$BOX/home" XDG_RUNTIME_DIR="$BOX/run" LANG=C.UTF-8 USER="$USER" \
  APP="$APP" BOX="$BOX" MONITOR="$MONITOR" SHELL=/bin/bash XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=GNOME \
  WAYLAND_DISPLAY=coloryard-test GDK_BACKEND=wayland GVFS_DISABLE_FUSE=1 timeout 55 dbus-run-session -- bash -c "$inner" 2>"$BOX/stderr.log"
grep -E "WARNING.*(portal|access)|JS ERROR" "$BOX/stderr.log" "$BOX/shell.log" | cut -d: -f2- | cut -c1-300
for m in $(awk -v b="$BOX/" 'index($2, b) == 1 {print $2}' /proc/mounts); do fusermount3 -uz "$m"; done # isolated portal mounts
[ -n "$KEEP" ] && echo "logs: $BOX" || rm -rf --one-file-system "$BOX"
