#!/bin/bash
# Run the experiment. GNOME only shows its permission dialog to an app with a
# .desktop file, so install a temporary one and remove it on exit.
cd "$(dirname "$0")" || exit 1
id=cl.ffr.coloryard.experiment.eyedropper-wayland
file="${XDG_DATA_HOME:-$HOME/.local/share}/applications/$id.desktop"
mkdir -p "$(dirname "$file")"
printf '[Desktop Entry]\nType=Application\nName=Coloryard Wayland experiment\nExec=%s\nNoDisplay=true\n' "$PWD/run.sh" > "$file"
trap 'rm -f "$file"' EXIT
echo 'Starting in a few seconds...'
sleep 6 # GNOME notices new applications with a delay of about 5 s
tinyjs dev
