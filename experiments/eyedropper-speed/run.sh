#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Measures how long the eyedropper takes to open on Wayland, step by step, in a temporary
# copy of the app. See README.md.
[ -n "$WAYLAND_DISPLAY" ] && [ "$XDG_SESSION_TYPE" = wayland ] || { echo 'This measures Wayland: run it from a terminal of a Wayland session.'; exit 1; }
[ -z "$SNAP" ] && [ -z "$FLATPAK_ID" ] || { echo 'Use a normal terminal, not one inside a Snap or Flatpak app.'; exit 1; }
here=$(cd "$(dirname "$0")" && pwd) || exit 1
root=$(cd "$here/../.." && pwd) || exit 1
copy=$(mktemp -d) || exit 1
log="$here/out/$(date +%Y%m%d-%H%M%S).log"
finish() {
  rm -rf --one-file-system "${copy:?}"
  if [ -e "$log" ]; then python3 "$here/summary.py" "$log" | tee "${log%.log}.txt"; echo; echo "Saved in ${log%.log}.txt"; fi
}
trap finish EXIT
cp -r "$root/package.json" "$root/tinyjs.json" "$root/src" "$root/tools" "$copy/" || exit 1
python3 "$here/patch.py" "$copy" || exit 1
mkdir -p "$here/out"
echo 'Opening Coloryard. Pick colors as README.md says, and then close its window.'
bash "$copy/tools/dev-wayland.sh" 2>&1 | tee -i "$log"
