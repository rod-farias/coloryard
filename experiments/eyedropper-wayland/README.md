# Eyedropper experiment (Wayland)

Disposable code. It answers one question: can a tinyjs app get a frozen-screen
eyedropper on Wayland, where only the desktop portal may capture the screen?

## Requirements

- A Wayland session with a Screenshot portal (GNOME or KDE Plasma)
- `libwebkit2gtk-4.1-0` and tinyjs 0.83.1 or newer (`tinyjs doctor` checks both)

## Run it by hand

Use a normal terminal, **not** one inside a Snap or Flatpak editor: the portal
would take the app for that editor and refuse the permission dialog.

    ./run.sh

Two windows open. Leave "Known colors" uncovered, press **Pick a color** and
allow the screenshot. Then move the pointer, zoom with the wheel and click.
Repeat it once, to see whether the desktop asks again.

Each attempt writes `out/result-N.json`: timings, sizes and settings, never the
image. The capture itself is deleted as soon as it is loaded. `run.sh` installs a
temporary `.desktop` file and removes it on exit.

## Automated check

`measure/headless-gnome.sh` runs everything in an invisible, isolated GNOME
session. It needs `gnome-shell` and `python3-dbus`, and works from any session.

## What we learned

- No helper program is needed: `dbus.js` talks to the portal from JavaScript.
- The app must register its own ID with the portal before any other call.
- GNOME only shows the permission dialog to the focused app, and only if its
  `.desktop` file is installed. So ask first, and hide our window afterwards.
- The desktop remembers the permission, in its permission store. Asking there first
  avoids a second screenshot: GNOME flashes at each one, and Plasma leaves a bouncing
  icon that would appear in the next.
- GNOME takes about 5 s to notice a newly installed `.desktop` file.
