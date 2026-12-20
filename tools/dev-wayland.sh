#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# tinyjs dev for Wayland. The desktop only asks for permission to capture the screen to
# an app of the applications menu. A built app adds itself to it; here it is added while
# the app is open, unless it is already there.
cd "$(dirname "$0")/.." || exit 1
file="${XDG_DATA_HOME:-$HOME/.local/share}/applications/cl.ffr.coloryard.desktop"
if [ ! -e "$file" ]; then
  mkdir -p "$(dirname "$file")"
  printf '[Desktop Entry]\nType=Application\nName=Coloryard\nExec=%s\nNoDisplay=true\n' "$PWD/tools/dev-wayland.sh" > "$file"
  trap 'rm -f "$file"' EXIT
  sleep 6 # GNOME takes about 5 s to notice it
fi
tinyjs dev
