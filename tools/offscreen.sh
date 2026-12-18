#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Uses the real app on an invisible X11 display, with an empty home of its own, so that
# it neither opens windows on your screen nor touches your palettes.
#
#   tools/offscreen.sh [scenario.sh]
#
# The scenario is a Bash script that can use the functions below. Without one, it opens
# the app and its first proposal. Screenshots go to dist/offscreen/. Only one run at a
# time: they share the .build folder. Other settings:
#   LANG_UI=es_CL.UTF-8   language of the system       SCREEN=1400x1000   display size
#
# Needs: xvfb xfwm4 xdotool imagemagick dbus

if [ "$1" = --inside ]; then
  xfwm4 --compositor=off > /dev/null 2>&1 &
  sleep 1
  open_app() {
    tinyjs dev >> "$OUT/app.log" 2>&1 & app=$!
    window=$(timeout 15 xdotool search --sync --onlyvisible --name '^Coloryard$' | tail -1)
    [ -n "$window" ] || { echo 'the app did not open'; cat "$OUT/app.log"; exit 1; }
    sleep 2.5
    xdotool windowfocus "$window"
  }
  click() { xdotool mousemove --window "$window" "$1" "$2" click 1; sleep .6; } # x y, inside the window
  keys() { xdotool key "$@"; sleep .4; } # such as: keys ctrl+z
  write() { xdotool type "$1"; sleep .4; }
  shot() { sleep .4; import -window "${2:-$window}" "$OUT/$1.png"; } # name [root: the whole screen]
  close_app() {
    xdotool windowfocus "$window" key alt+F4
    sleep 1.5
    ! kill -0 "$app" 2> /dev/null || echo 'the app is still running'
  }
  if [ -n "$2" ]; then source "$2"; else
    open_app; shot 1-start
    click 250 420; shot 2-proposal
    close_app
  fi
  exit
fi

scenario=${1:+$(realpath "$1")}
cd "$(dirname "$0")/.." || exit 1
tinyjs=$(readlink -f "$(command -v tinyjs)") || { echo 'tinyjs is not installed'; exit 1; }
box=$(mktemp -d) || exit 1
trap 'rm -rf --one-file-system "${box:?}"' EXIT
mkdir "$box/home" "$box/bin"; mkdir -m 700 "$box/run"
ln -s "$tinyjs" "$box/bin/tinyjs"
out="$PWD/dist/offscreen"
mkdir -p "$out"
rm -f "${out:?}"/*.png "${out:?}/app.log"
env -i PATH="$box/bin:/usr/bin:/bin" HOME="$box/home" XDG_RUNTIME_DIR="$box/run" LANG="${LANG_UI:-en_US.UTF-8}" \
  GVFS_DISABLE_FUSE=1 OUT="$out" timeout "${TIME_LIMIT:-60}" dbus-run-session -- \
  xvfb-run -a -s "-noreset -screen 0 ${SCREEN:-1400x1000}x24" bash tools/offscreen.sh --inside "$scenario" 2> "$box/errors"
status=$?
[ $status = 0 ] || tail "$box/errors"
ls "$out"
exit $status
