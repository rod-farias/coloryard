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
| `npm run site` | Writes the website in `dist/site/` and shows it at `http://localhost:8000/` |
| `tools/offscreen.sh` | Uses the real app on an invisible X11 display and takes screenshots |
| `tools/screenshots.sh` | Takes the screenshots of the READMEs and the website again, in both languages |
| `tools/package-linux.sh` | Builds the app and makes the `.tar.gz` and the `.deb`, in `dist/packages/`. Like `tinyjs build`, it empties `dist/` first |
| `tools/package-windows.ps1` | On Windows, the same for the `.zip` and the installer. It needs Inno Setup: `winget install JRSoftware.InnoSetup` |
| `tools/wayland.sh` | Uses the real app in an invisible Wayland session, of `kde` or `gnome`, and takes screenshots, like `tools/offscreen.sh` |
| `tools/dev-wayland.sh` | `tinyjs dev` for Wayland, where the eyedropper needs the app to be in the applications menu |
| `tools/windows.ps1` | Uses the real app on Windows and takes screenshots, like `tools/offscreen.sh`; see [Tests on Windows and Wayland](#tests-on-windows-and-wayland) |

`tools/offscreen.sh` also runs your own scenario; its first lines explain how. On
Debian and Ubuntu it needs `sudo apt install xvfb xfwm4 xdotool imagemagick dbus`.
`tools/fake-portal.py` lets it try the eyedropper of Wayland too.

## Downloads made by GitHub

`.github/workflows/packages.yml` runs the tests on Linux and Windows at each push to
`main`. It also makes the four downloads, with the two scripts of the table above:

- **To try them:** on GitHub, **Actions › Tests and packages › Run workflow**, or
  `gh workflow run packages.yml`. They stay 14 days in the page of that run, in
  `coloryard-packages`, with a screenshot of the app opened on Linux.
- **For a version:** pushing the tag `vX.Y.Z` leaves them in a draft in **Releases**, which
  only people who can write in the repository see. Put in it the text of
  `docs/releases/`, which tells people what is new, try the files and press
  **Publish release**. The tag must match the version in `package.json` and `tinyjs.json`.
  To repeat it, delete the draft first.

### The website

`.github/workflows/website.yml` publishes `site/` on GitHub Pages at each push to `main`
that changes it. After publishing a version of the app, change `VERSION` in
`tools/site.js`, so that the website offers its files. The address is set in **Settings ›
Pages** of the repository, and in the DNS of `ffr.cl` it is a `CNAME` from `coloryard` to
`rod-farias.github.io`.

### Changing the version of tinyjs

- The version and the checksums of its files are in that workflow, and the version also in
  `tinyjs.json` and at the top of this file.
- `LICENSES/THIRD-PARTY.txt` has the licenses of what tinyjs carries, and the scripts that
  make the downloads stop if it is for another version. Review it before changing its third
  line. The version of txiki.js is in the `release.yml` of tinyjs, and its libraries are in
  the folder `deps` and the `package.json` of txiki.js. `readelf -sW ~/.tinyjs/bin/tjs`
  lists, as `FILE`, the sources that really are in the program for Linux. The one for
  Windows also carries libffi, and its launcher the runtime of MinGW-w64 and the header of
  WebView2.

## Tests on Windows and Wayland

What PLAN.md has not tried outside Linux X11. A Claude Code session on that system can
do them, so that screenshots and commands do not have to be copied from one computer to
another: ask it to run the tests of this section for Windows, GNOME or KDE.

### Before

- Set up the computer as above, and install Claude Code. On Wayland, start Claude Code
  and the app from a normal terminal, not from VS Code installed as a Snap.
- First round at a scale of 100 %; the maintainer then changes the scale for a second
  one: 200 % or a fractional one on Wayland, above 150 % on Windows.
- Images to try are in `tools/test-images/`: the same logo as PNG, JPEG, WebP, GIF, BMP
  and SVG, whose colors are exactly `#ffffff`, `#1f4e9e` and `#f5b700` (nearly, in the
  JPEG and the WebP), and `transparent.png`, the logo without a background. `site.css` is a style
  sheet: **From a file** finds 9 colors, without those of its dark theme, and chooses
  `#0b6e4f #f2a541 #7b2cbf #fbf8f1 #1d2a33`, with the green as the main color of the six
  proposals; in the detail of **Faithful**, Success,
  Warning and Error are `#2a9d8f #e9c46a #c1121f`.
- Screenshots and input:
  - **Windows:** `tools/windows.ps1` runs a scenario; its first lines explain how. It
    uses the visible screen, and the app keeps its usual data, so use a virtual machine.
  - **KDE:** `spectacle -b -n -f -o file.png` for screenshots; clicks and keys with
    `ydotool`, which needs access to `/dev/uinput`, set up once by the maintainer with
    `sudo`. Images to paste with `wl-copy < file.png` (package `wl-clipboard`), and
  text with `wl-copy < tools/test-images/site.css`.
  - **GNOME:** the most closed. In an invisible session, as below, it can be done; in the
    real one, ask the maintainer for the screenshots.
  - **Either of them, in an invisible session:** `tools/wayland.sh kde` or
    `tools/wayland.sh gnome` runs a scenario in Python, with the real portal, without
    `sudo` and without using the screen; its first lines, and those of `tools/wayland.py`,
    explain how. It cannot tell the speed, and it has a single monitor.
- Scenarios are disposable: keep them out of the repository. Look at every screenshot.
- Coordinates in the scenarios are pixels of the page at 96 DPI, as in the screenshots
  of `tools/offscreen.sh`; `tools/windows.ps1` multiplies them by the scale.

### Checks

At each scale; how it looks on X11 is described in the “Done” sections of PLAN.md.

On Windows most of this was tried in the QEMU virtual machine: for 0.12.1 at 100, 125 and
150 %, for 0.15.1 at 100 and 175 %, and for 0.16.0 the Office files. The
limits of size of 0.16.0, the palette files of 0.17.0, the dark palettes of 0.18.0 and the
gradients of 0.19.0 to 0.21.0, also in PowerPoint, were tried in the real window at 100 %.
See those sections of PLAN.md. Left there: other scales of the system.

The full list is for Wayland, where most of it was tried for 0.15.3; see what is left in
that section of PLAN.md. A physical Windows PC waits for the first built `.exe`
(PLAN.md, “Later”).

1. **Window:** it opens with room for a page of 1180×720 (larger with the scale). In
   **Colors**, the **Codes**, **Combinations**, **Contrast** and **Gradient** tabs need no vertical
   scroll bar; **Colors by name** does. The same while a color is chosen for another
   view (**Palettes**, click **Color 1**, **Choose with the full tool**), with the
   **Choosing** bar inside the top bar.
2. **Palettes:** the six proposals in rows of three. In a palette, the title on one
   line, the mockups not cut, and the color list starting level with the slide.
3. **Color picker** (0.9.0): the sliders and the number fields look right (Windows draws
   sliders its own way); dragging the area, the hue and a slider changes the color. In
   the panel beside a color, **Cancel** and Esc bring the color back, **OK** and a click outside keep it.
   **Choose with the full tool** and **Use this color** go back to the same place.
4. **Images** (0.8.0): **From an image** with each of the six formats, through the
   button and its file dialog; the colors found must be those above, and SVG is the
   most doubtful, in WebView2. Paste with Ctrl+V an image on the clipboard. Dragging a
   file from the file manager onto the window: ask the maintainer. The numbered dots on
   the thumbnail; a click on the image replaces the chosen color. In the mockups, the
   logo framed, and with `transparent.png` the checkbox that removes the background.
5. **Eyedropper:** its button shows; the frozen screen appears at its true size, with
   no jump; picking the blue of the logo, open in an image viewer, gives `#1f4e9e`; Esc
   cancels. On Wayland, use `tools/dev-wayland.sh`: the desktop asks for permission the
   first time; note whether it asks again the next time. On Windows, click several
   times near the corners of the screen: note whether a click is lost (seen before, not
   explained).
6. **Export:** the **Export…** window fits, in both languages. **Copy** puts the CSS
   or the Tailwind theme on the clipboard; each **Save…** opens a save dialog with the
   name of the palette and writes the file. In LibreOffice, opening the `.oxt` installs
   the palette in the color menus; on Windows, also by a double click.
7. **Style sheets** (0.15.0): **From a file** with `site.css`, through the button and
   by dragging it from the file manager onto the window, with the results above; a
   dragged image must go to **From an image** instead. Open `site.css` in a text
   editor, copy all its text and paste it with Ctrl+V in **From a file**. Clicking a
   color found replaces the chosen one.
8. **Office files** (0.16.0): **From a file** with the files of
   `tools/test-office/`, through the button and by dragging them.
   `complex.pptx` chooses `#156082 #196b24 #e97132`, `complex.xlsx` the same three with the
   last two swapped. The tooltip of a color
   says from which color of the theme it comes. A new document with only black text gives
   the colors of its theme with a notice, and a file with a password, a message.
9. **Palette files** (0.17.0): export a palette for GIMP, for Adobe and as design
   tokens, and open the three files in **From a file**, through the button and by dragging
   them. Its main color is number 1 and its accent number 2, and the tooltips have the names. A palette
   of GIMP or LibreOffice, such as `Tango.gpl`, gives a notice that its main colors are
   not known. If there is one, an `.ase` saved by an Adobe program or Affinity.
10. **Dark palettes** (0.18.0): in a palette, **Light / Dark** changes the three
   mockups, the colors and the charts. Adjust it in the dark, save it, and open it again
   after a restart. Export the dark version to PowerPoint: the slides are dark, and so is
   another presentation to which its theme is applied (Design › Themes › Browse for Themes).
11. **Gradient** (0.19.0): in **Colors**, both mixes from `#1f4e9e` to `#d9622b`, the four
   directions, and copying a step, all of them and the CSS. Changing **To** does not change
   the colors of **Contrast**. The border of the chosen buttons is even on the four sides.
12. **The gradient of a palette** (0.20.0): **Gradient**, beside **Export…**, opens it with
   the main color and the accent, also from the dark version. The bar at the top and Esc go
   back to the same place of the palette.
13. **A gradient in PowerPoint** (0.21.0): in **Gradient**, **PowerPoint…** saves a presentation, once
   for each direction and mix. It opens without a repair message; the shape and the
   background of the second slide look as in the app; Format Shape shows 10 editable stops;
   and the shape keeps its colors when it is pasted in another presentation.

### Afterwards

Tell the maintainer what passed and what did not, with the screenshots that show it.
Fixes follow the usual way: one step at a time, with the maintainer's approval. Once
approved, update the lines of PLAN.md that say what has not been tried there.

## Where things are

| Folder | Content |
|---|---|
| `src/frontend/engine/` | Colors only, with no interface: conversions, contrast, scales, color systems, proposals, adjustments, colors from an image, a style sheet, an Office file (`office/`) or a palette file, codes of other programs, named colors, combinations, gradients, the suggested palettes (`gallery.js`), export (CSS, PowerPoint) |
| `src/frontend/` | The interface. `app.js` joins the pieces; `eyedropper.*` is the magnifier, a window of its own; `file-input.js` brings an image or a file in; `image-*.js` read an image and show it, and `source-panel.js` shows the colors of a file, both with `numbered-colors.js`; `gallery-panel.js` shows the suggested palettes; `color-tool.js` is the Color tab, with `color-picker.js`, `harmony-view.js`, `contrast-view.js` and `gradient-view.js`, the last two with the pair of colors of `color-pair.js`; `color-popover.js` has the same controls in a panel beside a color |
| `src/frontend/locales/` | All the texts, in English and Spanish |
| `src/backend/` | What a page cannot do: capture the screen, read a pasted image and write the library file |
| `test/` | Same structure as `src/` |
| `packaging/` | What the downloads carry besides the app |
| `.github/` | What GitHub does by itself: the tests, the downloads and publishing the website, see [Downloads made by GitHub](#downloads-made-by-github) |
| `docs/releases/` | What the page of each published version says, in English |
| `site/` | The website: its two pages, `home.html` and `guide.html`, inside `page.html`; the texts in both languages, with the screens of the guide; and the styles. `tools/site.js` joins them with the screenshots, and has the version to download, to change after publishing one |
| `docs/languages/` | The two buttons that change the language of the READMEs and the website |
| `docs/screenshots/` | The screenshots of the READMEs and the website, made by `tools/screenshots.sh` |
| `assets/`, `brand/` | The icon of the app, and the logo for the README and the website |

The disposable code that answered technical questions, `experiments/`, was taken out after
0.21.0. The mentions of it in PLAN.md and in comments refer to the tag `v0.21.0`.

The engine is inside `src/frontend` because the page can only read its own folder.

## Good to know

- Run the app from a normal terminal. Inside an editor installed as a Snap, such as
  VS Code, Wayland takes it for that editor.
- The eyedropper captures the screen with tinyjs on Windows and X11, and with the
  desktop portal on Wayland (`src/backend/portal.js`). Its button only appears where
  one of them works.
- Two runs of the app from the same folder disturb each other: they share `.build`.
