#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Installs the .deb, opens the app on an invisible display and removes it. It changes the
# system, so it is only for GitHub Actions. The screenshot goes to dist/check/.
set -e
cd "$(dirname "$0")/.."
[ "$GITHUB_ACTIONS" = true ] || { echo 'only for GitHub Actions: it installs packages'; exit 1; }

if [ "$1" = --inside ]; then
  xfwm4 --compositor=off > /dev/null 2>&1 &
  sleep 1
  coloryard > dist/check/app.log 2>&1 & app=$!
  window=$(timeout 40 xdotool search --sync --onlyvisible --name '^Coloryard$' | tail -1)
  [ -n "$window" ] || { echo 'the app did not open'; cat dist/check/app.log; exit 1; }
  # The page may take a while without a graphics card. With its six proposals it has more
  # than 2000 colors; before its code runs, with only the title and empty boxes, 155.
  for _ in $(seq 30); do
    sleep 1
    import -window "$window" dist/check/start.png
    colors=$(identify -format %k dist/check/start.png)
    [ "$colors" -lt 1000 ] || break
  done
  echo "colors in the window: $colors"
  [ "$colors" -ge 1000 ] || { echo 'the window has no proposals'; cat dist/check/app.log; exit 1; }
  xdotool windowfocus "$window" key alt+F4
  for _ in $(seq 10); do sleep 1; kill -0 "$app" 2> /dev/null || exit 0; done
  echo 'the app did not close'
  exit 1
fi

mkdir -p dist/check
sudo apt-get update -qq
sudo apt-get install -y -qq --no-install-recommends xvfb xauth xfwm4 xdotool imagemagick dbus > /dev/null
sudo apt-get install -y -qq --no-install-recommends ./dist/packages/coloryard_*_amd64.deb
timeout 120 dbus-run-session -- xvfb-run -a -s '-noreset -screen 0 1400x1000x24' bash .github/check-deb.sh --inside

entry=${XDG_DATA_HOME:-$HOME/.local/share}/applications/cl.ffr.coloryard.desktop
[ ! -e "$entry" ] || { echo "the app left $entry"; exit 1; }
sudo apt-get purge -y -qq coloryard
for left in /usr/lib/coloryard /usr/bin/coloryard /usr/share/applications/cl.ffr.coloryard.desktop; do
  [ ! -e "$left" ] && [ ! -L "$left" ] || { echo "$left is still there"; exit 1; }
done
echo 'installed, opened, closed and removed'
