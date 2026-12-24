#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Uses the real app in an invisible Wayland session of KDE Plasma or GNOME, with its real
# portal and an empty home of its own, so that it neither opens windows on your screen nor
# touches your palettes. For X11, see tools/offscreen.sh.
#
#   tools/wayland.sh kde|gnome [scenario.py]
#
# The scenario is a Python script that starts with `from wayland import *`; the functions
# are in tools/wayland.py. Without one, it opens the app and its first proposal.
# Screenshots go to dist/wayland/kde or dist/wayland/gnome. Kde and gnome can run at once,
# but not two of the same. Other settings:
#   LANG_UI=es_CL.UTF-8   language of the system       SCREEN=1920x1080   display size, at 100 %
#   SCALE=1.5             scale of the desktop         TIME_LIMIT=90      seconds for the scenario
#
# It runs a copy of the working tree, and draws without the graphics card: it is no
# measure of the speed.
#
# Needs: python3-dbus python3-pil, and kwin-wayland xdg-desktop-portal-kde kscreen, or
# gnome-shell xdg-desktop-portal-gnome. For noise(), python3-gi.

if [ "$1" = --session ]; then
  # Only the scenario writes to the terminal, through 3; the rest goes to session.log.
  exec 3>&1
  exec dbus-run-session -- bash tools/wayland.sh --inside "$2" >&2
fi
if [ "$1" = --inside ]; then
  dbus-update-activation-environment --all 2> /dev/null
  if [ "$DESKTOP" = kde ]; then
    kwin_wayland --virtual --width "$WIDTH" --height "$HEIGHT" --no-lockscreen --socket "$WAYLAND_DISPLAY" > "$OUT/desktop.log" 2>&1 & desktop=$!
  else
    gsettings set org.gnome.shell enabled-extensions "['unsafe@test']"
    gsettings set org.gnome.shell welcome-dialog-last-shown-version 99
    gnome-shell --headless --no-x11 --wayland-display="$WAYLAND_DISPLAY" --virtual-monitor "${WIDTH}x$HEIGHT" > "$OUT/desktop.log" 2>&1 & desktop=$!
  fi
  for _ in $(seq 100); do [ -S "$XDG_RUNTIME_DIR/$WAYLAND_DISPLAY" ] && break; sleep .1; done
  sleep 3
  timeout -k 5 "$TIME_LIMIT" python3 -u "${2:-tools/wayland.py}" >&3 2>&3; status=$?
  [ $status != 124 ] || echo 'the scenario took too long' >&3
  # D-Bus first and the desktop last. Otherwise D-Bus starts the portal again without a
  # screen, it aborts, and Ubuntu shows an error window to the person at the computer.
  group=$(cut -d: -f3 /proc/self/cgroup)
  pkill -KILL -x dbus-daemon --cgroup "$group"; sleep .2
  for pid in $(cat "/sys/fs/cgroup$group/cgroup.procs"); do
    [ "$pid" = $$ ] || [ "$pid" = $PPID ] || [ "$pid" = $desktop ] || kill -KILL "$pid" 2> /dev/null
  done
  kill -KILL $desktop 2> /dev/null
  exit $status
fi

desktop=$1
case $desktop in
  kde) shell=kwin_wayland names='XDG_CURRENT_DESKTOP=KDE KDE_FULL_SESSION=true KDE_SESSION_VERSION=6 QT_QPA_PLATFORM=wayland KWIN_WAYLAND_NO_PERMISSION_CHECKS=1 KWIN_SCREENSHOT_NO_PERMISSION_CHECKS=1' ;;
  gnome) shell=gnome-shell names='XDG_CURRENT_DESKTOP=GNOME' ;;
  *) echo 'usage: tools/wayland.sh kde|gnome [scenario.py]'; exit 1 ;;
esac
command -v $shell > /dev/null || { echo "$shell is not installed"; exit 1; }
scenario=
if [ -n "$2" ]; then scenario=$(realpath -e "$2") || exit 1; fi
cd "$(dirname "$0")/.." || exit 1
tinyjs=$(readlink -f "$(command -v tinyjs)") && [ -n "$tinyjs" ] || { echo 'tinyjs is not installed'; exit 1; }
out="$PWD/dist/wayland/$desktop" unit="coloryard-test-$desktop"
! systemctl --user --quiet is-active "$unit" || { echo "another run in $desktop has not finished"; exit 1; }
mkdir -p "$out"
rm -f "${out:?}"/*.png "${out:?}"/*.log

box=$(mktemp -d) || exit 1
clean() {
  systemctl --user stop "$unit" 2> /dev/null
  # The portal mounts a folder in the runtime folder.
  awk -v box="$box/" 'index($2, box) == 1 { print $2 }' /proc/mounts | while read -r mount; do fusermount3 -uz "$mount"; done
  rm -rf --one-file-system "${box:?}"
}
trap clean EXIT
trap 'exit 130' INT TERM
home="$box/home" apps="$box/home/.local/share/applications"
mkdir "$box/app" "$box/bin"; mkdir -m 700 "$box/run"
mkdir -p "$home/Pictures" "$apps" # without Pictures, the portal of Plasma cannot capture
ln -s "$tinyjs" "$box/bin/tinyjs"
git ls-files -z --cached --others --exclude-standard | tar c --null --ignore-failed-read -T - 2> /dev/null | tar x -C "$box/app"
# The desktop only asks for permission to an app of the menu; see tools/dev-wayland.sh.
printf '[Desktop Entry]\nType=Application\nName=Coloryard\nExec=true\nNoDisplay=true\n' > "$apps/cl.ffr.coloryard.desktop"
if [ "$desktop" = gnome ]; then
  # Lets the scenario find the windows and take screenshots. Only in this home.
  extension="$home/.local/share/gnome-shell/extensions/unsafe@test"
  mkdir -p "$extension"
  printf '{"uuid":"unsafe@test","name":"unsafe","description":"Tests","shell-version":["%s"]}' "$(gnome-shell --version | grep -o '[0-9]*' | head -1)" > "$extension/metadata.json"
  echo 'export default class { enable() { global.context.unsafe_mode = true; } disable() {} }' > "$extension/extension.js"
fi
size=${SCREEN:-1920x1080} scale=${SCALE:-1} limit=${TIME_LIMIT:-90}
pixels() { awk -v side="$1" -v scale="$scale" 'BEGIN { printf "%d", side * scale + .5 }'; }
# systemd-run leaves the caller's identity behind: inside an editor, the portal would take
# the app for that editor.
systemd-run --user --quiet --pipe --wait --collect --unit="$unit" --property=KillSignal=SIGKILL \
  --property=RuntimeMaxSec=$((limit + 60)) --working-directory="$box/app" -- \
  env -i PATH="$box/bin:/usr/bin:/bin" HOME="$home" XDG_RUNTIME_DIR="$box/run" LANG="${LANG_UI:-en_US.UTF-8}" USER="$USER" SHELL=/bin/bash \
  XDG_SESSION_TYPE=wayland WAYLAND_DISPLAY=coloryard-test GDK_BACKEND=wayland GVFS_DISABLE_FUSE=1 LIBGL_ALWAYS_SOFTWARE=1 $names \
  PYTHONPATH="$box/app/tools" PYTHONDONTWRITEBYTECODE=1 DESKTOP="$desktop" OUT="$out" SCALE="$scale" TIME_LIMIT="$limit" \
  WIDTH="$(pixels "${size%x*}")" HEIGHT="$(pixels "${size#*x}")" \
  bash tools/wayland.sh --session "$scenario" 2> "$out/session.log" &
wait $! # in the background, so that an interruption is attended at once
status=$?
ls "$out"
exit $status
