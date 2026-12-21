# Development

How to set up a computer and find the way around. The design, the decisions and the
next step are in [PLAN.md](PLAN.md).

## Set up a computer

1. Node.js 22 or newer, only for the tests and the preview page. There are no packages
   to install.
2. On Linux, WebKitGTK: `sudo apt install libwebkit2gtk-4.1-0` on Debian and Ubuntu.
3. [tinyjs](https://tinyjs.app/). The app was made with 0.83.1, and tinyjs changes
   quickly, so start with that version:

       curl -fsSL https://tinyjs.app/install | TINYJS_VERSION=v0.83.1 sh

   It goes to `~/.tinyjs`, with a link in the `PATH`, and needs no administrator
   rights. `tinyjs doctor` checks the result. Its documentation for this version is in
   `~/.tinyjs/skill/references`.
4. The repository. While it is private, GitHub asks for an account with access:

       gh auth login
       gh repo clone rod-farias/coloryard

5. In the new folder, the identity for commits; see [CLAUDE.md](CLAUDE.md).

Check that everything works with `npm test` and `tinyjs dev`.

Optional, for checks: `xvfb xfwm4 xdotool imagemagick dbus` for `tools/offscreen.sh`,
and LibreOffice to look at an exported PowerPoint file without opening a window:

    soffice -env:UserInstallation=file:///tmp/lo-profile --headless --convert-to pdf file.pptx

On Windows 11, to run the app only tinyjs is needed, from PowerShell and without
administrator rights. Open a new terminal afterwards, so that it finds the command:

    $env:TINYJS_VERSION = 'v0.83.1'
    irm https://tinyjs.app/install.ps1 | iex

Saved palettes are not in the repository. To take them to another computer, copy
`library.json` from the data folder of the app, on Linux
`~/.local/share/cl.ffr.coloryard/`, while the app is closed.

## Commands

| Command | What it does |
|---|---|
| `tinyjs dev` | Opens the app |
| `npm test` | Runs all the tests |
| `npm run preview -- "#1f4e9e"` | Writes `dist/preview.html`, to judge the engine by eye |
| `tools/offscreen.sh` | Uses the real app on an invisible X11 display and takes screenshots |
| `tools/dev-wayland.sh` | `tinyjs dev` for Wayland, where the eyedropper needs the app to be in the applications menu |

`tools/offscreen.sh` also runs your own scenario; its first lines explain how. On
Debian and Ubuntu it needs `sudo apt install xvfb xfwm4 xdotool imagemagick dbus`.
`tools/fake-portal.py` lets it try the eyedropper of Wayland too.

## Where things are

| Folder | Content |
|---|---|
| `src/frontend/engine/` | Colors only, with no interface: conversions, contrast, scales, color systems, proposals, adjustments, colors from an image, codes of other programs, named colors, combinations, export (CSS, PowerPoint) |
| `src/frontend/` | The interface. `app.js` joins the pieces; `eyedropper.*` is the magnifier, a window of its own; `image-*.js` bring an image in, read it and show it; `color-tool.js` is the Color tab, with `color-picker.js`, `harmony-view.js` and `contrast-view.js`; `color-popover.js` has the same controls in a panel beside a color |
| `src/frontend/locales/` | All the texts, in English and Spanish |
| `src/backend/` | What a page cannot do: capture the screen, read a pasted image and write the library file |
| `test/` | Same structure as `src/` |
| `experiments/` | Disposable code that answered technical questions |

The engine is inside `src/frontend` because the page can only read its own folder.

## Good to know

- Run the app from a normal terminal. Inside an editor installed as a Snap, such as
  VS Code, Wayland takes it for that editor.
- The eyedropper captures the screen with tinyjs on Windows and X11, and with the
  desktop portal on Wayland (`src/backend/portal.js`). Its button only appears where
  one of them works.
- Two runs of the app from the same folder disturb each other: they share `.build`.
