# Coloryard: plan

A lightweight desktop app for Linux and Windows that turns a starting color, image or ready-made palette into a complete, usable color system.

> Status (2026-12-26): version 0.22.0, the first one to download, goes from one to five colors, an image, a style sheet, an Office file or a palette of another program to a saved palette, in a light and a dark version, exported to PowerPoint, LibreOffice, design programs and the web, and has a color tool of its own: picker, codes of other programs, names, combinations, contrast and gradients, laid out to fit a laptop screen, also above 96 DPI. It works on Linux X11. Up to 0.7.0 everything was also tried on Wayland (GNOME and KDE Plasma) and Windows 11, in virtual machines with one monitor; since then, only the parts listed under 0.12.1, 0.15.1 and 0.16.0 to 0.21.0 have been tried on Windows 11, and those under 0.15.3, 0.18.0 and “Tests on Wayland up to 0.20.0” on Wayland. Items marked **Proposed** have not been confirmed.

## Purpose

People who are not designers often choose colors awkwardly. Many tools hand out four or five attractive colors, but do not say which one is the background, which one goes on buttons, which gray to use, or whether the text is readable.

Coloryard proposes a complete palette, already applied to a realistic preview. The user then adjusts it and exports it.

**Audience:** anyone who needs good colors without knowing color theory, from people making PowerPoint slides at work to developers of websites and internal business applications.

## Decisions

- **Name:** Coloryard, confirmed in December 2026 after a trademark search by the maintainer: nothing in INAPI (Chile), and in the databases of WIPO and the USPTO only ended marks of the United States, “The Color Yard” (classes 31 and 42) and “Color by the Yard” (class 31). A seller of printed bottles and mugs in India uses the name too; no software with it was found.
- **Application ID:** `cl.ffr.coloryard`.
- **Versions:** each one adds something to try; see the “Done” sections below.
- **Distribution:** free and open source, under GPL-3.0-or-later. The GitHub repository starts private.
- **Platforms:** Windows, Linux X11 and Linux Wayland.
- **Size:** the app must be lightweight.
- **Language:** English for code, file names, comments, commits and everything public. A Spanish version of the README is kept alongside the English one.
- **Interface languages:** English and Spanish from the first version.
- **Programming language:** plain JavaScript, not TypeScript.
- **Approach:** the app proposes a full palette and the user adjusts it.
- **Eyedropper:** as complete as possible, working on a frozen screenshot rather than live video.
- **Framework:** explore tinyjs first. If it is not good enough, start over with something else.

## User flow (proposed)

1. **Choose the purpose:** presentation, content website, application, or just colors.
2. **Choose a starting point:**
   - a gallery of palettes, filtered by mood or hue
   - a central color
   - an image or logo
   - pasted HEX codes or a Color Hunt link
   - the eyedropper
3. **Compare proposals:** about six, each shown as a small real layout instead of color strips.
4. **Adjust:** lock colors, swap roles, and use global controls such as warmer, more muted or more contrast.
5. **Export and save.**

The interface has two levels: a simple one in plain words, and a detailed one with OKLCH values, scales and contrast figures.

## Palette engine (proposed)

Plain JavaScript with no dependency on the desktop framework, so it survives a framework change.

1. Pick the primary color by saturation and contrast, not by its position in the source palette. Only for a style sheet, the first color leads, as it is the one that the site uses most.
2. Assign background and text to the light and dark extremes, or create them if missing.
3. Derive tinted grays and light-to-dark scales.
4. Add success, warning and error colors that fit the rest.
5. Check contrast (WCAG) and color-blind distinction, and correct failures.

Calculations use OKLCH, which is closer to human perception than HSL. Classic harmonies (complementary, analogous, triadic) are only a starting point.

## Scope (proposed)

### First version

- All the starting points listed above
- Format conversion: HEX, RGB, HSL, OKLCH
- Roles, scales, contrast checks and color-blindness simulation
- Previews: slide with a chart, content website, application
- Export: PowerPoint theme colors, CSS variables, HEX
- Basic palette library

An Office color theme has 12 slots: two dark, two light, six accents and two for links. The six accents must be distinguishable in a chart.

### Later

- **Palette families:** related palettes that share grays and status colors but have distinct main colors, so that one system is not confused with another. Optionally, a fixed corporate color. The data model should allow for this from the start.
- Gradients of three or more colors, and exporting them to SVG (between two colors: done in 0.19.0, and to PowerPoint in 0.21.0)
- Import colors from existing CSS or SVG files

### Gallery sources

Only palettes of our own, decided by the maintainer on 2026-12-26: no catalog is copied, neither that of Color Hunt nor an openly licensed one. See “Prepared: suggested palettes”.

## Eyedropper

Take a screenshot, show it full screen, and let a magnifier work on that image. Proposed features:

- variable zoom, pixel grid and arrow-key movement
- area average (3x3, 5x5 or larger)
- several picks in a row, with history
- live HEX, RGB, HSL and OKLCH values
- contrast between two points
- palette extraction from a selected area

| Environment | Getting the image |
|---|---|
| Windows | tinyjs `captureScreen` |
| Linux X11 | tinyjs `captureScreen` |
| Linux Wayland | The desktop portal, in `src/backend/portal.js` |

### Risks

- **Wayland was the main risk**, now much lower: the portal can be used from tinyjs without a helper program. Each desktop's portal may still behave differently. Fallback: a simple one-click picker, where the portal offers one.
- tinyjs's own `pickColor` is not enough: it is unsupported on Windows and relies on the portal on Linux. The XFCE X11 development machine has no Screenshot portal.
- Multiple monitors, fractional scaling, and ICC or HDR color accuracy need testing.

## Framework: tinyjs (exploring)

Facts below come from the tinyjs documentation and repository, read on 2026-12-18. What was tested here is in the experiments below.

**For:** JavaScript throughout, apps of about 6 MB, MIT license, tray, clipboard, global shortcuts, and access to system libraries.

**Against:** very young (0.83.1), macOS is its primary platform, no documented `.deb`, AppImage or Windows installer, and no cross-compilation.

**Alternatives:** Tauri (lightweight, probably needs some Rust for the eyedropper), Electron (mature, but 150 MB or more), Qt (strong screen access, but the interface would not naturally be JavaScript).

### Experiments, in order

The code is disposable.

1. **X11 on XFCE:** capture, full-screen display and magnifier. Is it smooth and exact? If this fails, drop tinyjs.
   **Result (2026-12-18), one 1920x1080 monitor at 100 % scale:** exact in 65,536 of 65,536 test pixels, in every run. Button to magnifier took 0.6 to 1.6 s over four runs, including a deliberate 0.2 s wait. Pointer to frame: median about 11 ms, no gap over 50 ms while moving. The user noticed a flash and a misplaced magnifier on opening. Fixed by making the overlay transparent, setting it fullscreen before showing it, and drawing the magnifier only once it has its final size. Transparency depends on a compositor, so the flash may return without one. The user confirmed that the flash is gone and that the opening delay is noticeable but tolerable. **Experiment passed** on this setup; multiple monitors and scaling are still untested.
   Possible later improvement: shorten the fixed 0.2 s wait, and skip it when a global shortcut opens the eyedropper with the main window already hidden. See `experiments/eyedropper-x11/`.
2. **Wayland on GNOME:** the same, through the portal. If only this fails, evaluate a helper program before changing framework.
   **Preliminary result (2026-12-18), in an invisible, isolated GNOME 50 session at 1920x1080 and 100 % scale:** the full flow works in plain JavaScript, without a helper program. 65,536 of 65,536 test pixels exact. GNOME asked for permission once and remembered it. The second opening took 0.9 s. See `experiments/eyedropper-wayland/`.
   **Result (2026-12-19), by hand in an Ubuntu 26.04 virtual machine, GNOME 50, one monitor of 1280x800:** it works. At 100 %, 65,536 of 65,536 test pixels exact in 14 openings, 0.7 to 0.9 s each except the first. At 125 and 133 % the image and the magnifier are in place and the background color stays the same; the test pattern cannot be recognized there. GNOME asks for permission only once. **Experiment passed** on GNOME.
   To keep in mind for the app:
   - GNOME flashes the screen white at every screenshot, and apps cannot avoid it. The experiment took an extra one at the start of each run, for the permission dialog, so there were two flashes. Now it first asks the desktop whether the permission is there, without opening any dialog.
   - With fractional scaling the system reports a scale of 2. The true one is the width of the image divided by the width of the page.
   - With fractional scaling the pointer cannot reach the last column and row, because the page gets whole positions. The app had the same error, also on X11 with a scale of 2; fixed in `src/frontend/pointer.js`, and still to be checked on Windows. The arrow keys reach every pixel.

   **Result (2026-12-20), by hand in the same virtual machine, KDE Plasma 6.6:** it works, with no flash. At 100 %, every test pixel exact, in about 0.6 s; at 125 % the image and the magnifier are in place. Plasma asks for permission only once. **Experiment passed** on Plasma.
   - Plasma shows a bouncing icon beside the pointer after each screenshot, because its portal prepares a dialog that it does not use. It does not matter, unless there is a second screenshot at once: the icon appears in that one. It still happens the first time, when the permission is asked. Perhaps Plasma, unlike GNOME, can ask with our window already hidden, and then a single screenshot is enough; to be tried in the app.
   - In a virtual machine, scaling Plasma misplaces the pointer. It is not the app: stopping `spice-vdagentd` fixes it.

   Still pending: a physical PC (smoothness) and several monitors.
3. **Windows:** the same, with the real app instead of disposable code.
   **Result (2026-12-19), in a Windows 11 virtual machine with one monitor, run with `tinyjs dev`:** it works. The maintainer checked by eye that the eyedropper gives the exact colors of a test page and that the image and the magnifier are in place at 100, 125 and 150 %. The clipboard, the library and the looks are fine too. **Experiment passed** on this setup; a physical PC (real speed), several monitors and a built app are still untested.
   Three things needed fixing, all only for Windows:
   - Windows fades windows out, so Coloryard appeared as a ghost in the screenshot. Waiting 250 ms was not enough. tinyjs has no option for it, so `src/backend/windows.js` asks Windows directly to stop the fading, and waits 600 ms if it refuses.
   - tinyjs maximizes secondary windows instead of making them fullscreen, which left the taskbar out. The magnifier now takes the exact size of the monitor, above everything.
   - Another program got the foreground after picking. The main window now returns before the magnifier hides.

   Known limits, accepted: the icon in the taskbar moves for a moment, and the window that gets the focus when Coloryard hides may gain a shadow, which darkens the colors around it, not inside it.

## Next step

To be chosen with the maintainer.

Not recommended for now: reading the colors of a website from its address.

Pending:

- In the real Plasma, whether the app follows a dark theme of the system.
- In GNOME, by hand: change the file several times with **Change the file**. Once, in the tests of 0.18.0, a file did not load; see there.
- On Windows, the scale of the system itself since 0.16.0, and what 0.17.0 and 0.18.0 list as not tried.

Not seen on a physical PC, where on 2026-12-26 the eyedropper reached the edges and the corners, so it probably comes from the Windows virtual machine: sometimes a click in a corner of the screen does not pick the color, and trying again works. In a window of the virtual machine that is not fullscreen, the pointer leaves it at the edge and the click is lost, but it has also been seen in fullscreen. On 2026-12-23, with simulated clicks in the same virtual machine at 125 %, 16 out of 16 clicks in the corners picked the color at the first try, so the eyedropper itself does not seem to lose them.

Not from Coloryard: the agent of the Windows virtual machine, `vdagent`, keeps the clipboard busy for about 5 seconds after a picture is copied. Pasting before that fails, and Coloryard says that it could not read the image.

Not from Coloryard: in the Windows virtual machine the pointer disappears near the left edge of the screen, at any scale. It happens in Notepad too, so it comes from the virtual machine. In Coloryard the magnifier goes on working.

Not from Coloryard: with xfspaces, the maintainer's workspaces for XFCE, and its option that moves full-screen windows to a workspace of their own, the eyedropper goes to a new workspace, and when a color is picked the main window comes back there instead of on the original one. Coloryard cannot tell its window apart from other full-screen windows (tinyjs has no window types), and covering the screen without full screen could leave the XFCE panel above the frozen image. To be fixed in xfspaces, by bringing back the windows of the same application when full screen ends.

Until 0.22.0 all the tests on Windows were in a QEMU virtual machine. The files of 0.22.0 were then tried on a physical PC with one monitor; see below. Not tried: two monitors.

## Prepared: suggested palettes

A fourth way to start, asked for by the maintainer on 2026-12-26, to be included in a later version: the current one stays for a while. It is in the branch `palette-gallery`, not in `main`. The maintainer decided that the palettes are our own and go by categories; the rest is **Proposed**.

- **Palettes:** 48, six of each of eight kinds: work, calm, energy, elegant, nature, soft, cozy and digital (`src/frontend/engine/gallery.js`). They were made for Coloryard, color by color in OKLCH, by Claude. They were not compared with the catalogs of others.
- **Order of the colors:** main, accent, another one, background and text. The engine finds the same parts by itself, so nothing in it changes, and pasting the codes of a palette gives the same proposals.
- **What the tests ask of each one:** the order above, a main color and an accent that color-blind people can tell apart, six proposals, no other palette nearly the same, and a name in both languages.
- **Window:** a tab, **From a suggestion**, with one kind at a time, so that the proposals stay in view. **Change its colors** takes the palette to **From colors** (`src/frontend/gallery-panel.js`).
- **Name:** a saved palette is called as the suggestion, not as its main color; decided by the maintainer on 2026-12-26. So is the file of a proposal exported without saving. It is recognized by its five colors, so it also applies after **Change its colors** if none was changed.

No filter by color: with 48 palettes the kinds are enough; decided by the maintainer on 2026-12-26.

To decide: the palettes, by eye, and the kinds and names.

Not tried: Windows, Wayland and large scales. To include it: merge the branch, then the usual steps for a version, with the READMEs, the website and its screenshots.

## In progress: publishing

- [x] A history without the Office files of unknown license, in a new repository, `coloryard`, on GitHub since 2026-12-26 and public since that day. The old one is `coloryard-archive`, private and read-only; their histories must not be mixed.
- [x] Logo, chosen by the maintainer among three on 2026-12-25; see `brand/README.md`. The interface stays gray, so the logo is only in **Settings**.
- [x] **Settings** ends with the version, links to the source code and to report a problem, the license and who made it (`about.js`).
- [x] READMEs for people who are not designers, with six screenshots in each language, approved by the maintainer on 2026-12-26. `tools/screenshots.sh` takes them again. Since 0.22.0 they say how to download and install it.
- [x] Installers built by GitHub Actions, and a test on a physical Windows PC, also of the icon. Formats approved by the maintainer on 2026-12-26: for Windows, an installer (`.exe`, with Inno Setup) and a portable `.zip`; for Linux, a `.deb` and a `.tar.gz`. tinyjs makes the `.zip` and the `.tar.gz`; the other two are ours to add.
  - [x] Linux, 2026-12-26: `tools/package-linux.sh`. We make the `.tar.gz` too, to add the licenses and a note on how to use it. tinyjs brings its binaries already made, for glibc 2.35 or newer (Ubuntu 22.04, Debian 12), so it can run on any system. tinyjs writes a menu entry in the home of the person each time the app opens; an installed app removes it (`menu.js`), as it would hide the one of the `.deb` and stay after uninstalling. Both were used on X11 without tinyjs, on Ubuntu 26.04; the `.deb` was unpacked over a copy of the system, not installed. Not tried: a real installation, Wayland, Ubuntu 22.04, Debian and Mint.
  - [x] Windows, 2026-12-26: `tools/package-windows.ps1` makes the `.zip` and, with `packaging/windows/coloryard.iss`, the installer. The installer is only for the person who runs it, without an administrator; it warns when WebView2 is missing, as the app would not open and say nothing; and it keeps the palettes when uninstalling. Tried in the Windows 11 virtual machine at 100 %, in Spanish: the whole installer, opening the app from the Start menu, with no console and a single shortcut, the eyedropper, updating, uninstalling, the palettes after installing again, and the `.zip` in a folder with spaces. Three things were corrected:
    - It asked for the language each time; now only when the system is neither in English nor in Spanish.
    - Updating with the app open offered to close it and then failed, as `coloryard.exe` has no window of its own. Now it closes it.
    - Uninstalling with the app open left it running, with its files. Now it asks to close it first.
  - [x] The `.zip` is portable, approved by the maintainer on 2026-12-26: it brings a folder `data`, and with it beside the app tinyjs keeps the palettes there (`portable` in `tinyjs.json`) and does not touch the Start menu. Before, each time it opened, it pointed the shortcut there to itself, even with an installed copy. The installer does not bring the folder, so an installed app keeps its palettes in `%APPDATA%`. Tried in the virtual machine: both copies open at once, each with its palettes and the shortcut still of the installed one, and an update by copying `data` to a new folder. Not tried: a USB drive, and a network drive, where tinyjs uses `%APPDATA%`. On Linux the option would need a folder `Coloryard Data` beside the one of the app, which the `.tar.gz` does not bring, so nothing should change; not tried there.
  - [x] Windows on a physical PC with one monitor, by the maintainer on 2026-12-26, with the files of the draft of 0.22.0: everything as expected. SmartScreen shows its blue window before the installer, and before the app of the `.zip` only the first time. Its first view has only **Más información** and **No ejecutar**, as the READMEs suppose. The palettes are kept in the `.zip`, and in the installed app after uninstalling and installing again. The eyedropper opens fast and reaches the edges and the corners.
  - Windows, not tried: the warning about WebView2, Windows 10, two monitors, and a palette of 0.22.0 opened in PowerPoint, which that PC does not have. The export was tried in PowerPoint with earlier versions, and 0.22.0 does not change it.
  - [x] GitHub Actions, design approved by the maintainer on 2026-12-26: `.github/workflows/packages.yml`. A push to `main` runs the tests on Linux and Windows; **Run workflow** also makes the four files, with their checksums; a tag `vX.Y.Z` leaves them in a draft release, which the maintainer tries and publishes. On Ubuntu 24.04 the `.deb` is really installed, opened on an invisible display, closed and removed; on Windows Server 2025 the installer runs in silence and the app is not opened. The tag `v0.22.0` made the first draft release.
  - [x] The licenses of what tinyjs carries, 2026-12-26: `LICENSES/THIRD-PARTY.txt`, in the four downloads. The list comes from the sources of txiki.js 26.11.0 and tinyjs 0.83.1, compared with the files that the program for Linux says it was compiled from; for Windows, from how it is built and the names inside the programs. All of them allow giving them with an app under the GPL 3; no lawyer has looked at it. GitHub Actions made the four files with it, and the installer leaves it in its place.
- [x] Version 0.22.0, the first one published, on 2026-12-26, with nothing new in the app. Checked without signing in: the page, the link to the latest version, the issues, the pictures of both READMEs, and the four files, which match their checksums.
- [x] The website, on GitHub Pages with the address `coloryard.ffr.cl`, approved by the maintainer on 2026-12-26. One page in each language, in `site/`, with no cookies or trackers. The draft was approved by the maintainer on 2026-12-26, and `.github/workflows/website.yml` publishes it. At https://coloryard.ffr.cl since that day, with HTTPS; the pages, their files, the links and the downloads were checked there with Chromium and `curl`. Seen by the maintainer in Firefox too, on a computer and on a phone, with nothing to fix. Not tried: Safari.
- [x] A link to the website in the READMEs, in the page of the repository and, for the next version, in **Settings**, where it opens the page in the language of the app.
- [x] A tour of the screens in the website, **How to use it**, asked for by the maintainer, saying what each one is for. It has eight new screenshots in each language, made by `tools/screenshots.sh`. Approved by the maintainer and published on 2026-12-26, at `/guide/` and `/es/guia/`. Seen by the maintainer in Firefox too, on a computer and on a phone, with nothing to fix. Not tried: Safari.
- [x] Google Search Console: the maintainer verified the website and sent `sitemap.xml` on 2026-12-26. Left: looking, some days later, at whether its four pages appear.

**Proposed** for later: the Microsoft Store, which signs the app for free, and Flathub; `.rpm` and Arch if people ask for them. Not Snap.

**Settings** was checked with `tools/offscreen.sh` on X11: both languages, the dark theme, the links by mouse and by keyboard with a fake browser, and the notice when there is none. Not tried: Windows and Wayland.

## Done: a gradient in PowerPoint (0.21.0)

In **Colors › Gradient**, **PowerPoint…** saves a presentation (`exportGradientPptx` in `engine/pptx.js`). The first slide has the gradient in a shape, to copy it or to take it with Format Painter, and its steps; the second one has it as its background. Office mixes in RGB, so the way between the two colors is written in 10 stops, the most that PowerPoint lets edit. They are fixed colors, so they stay the same in another presentation.

The version also has the two things fixed after the tests on Wayland, described below: the diagonal at 45°, as in PowerPoint, and the eyedropper on the monitor of the app.

**Windows 11 and PowerPoint, on 2026-12-25**, with nothing to fix. The eight presentations, one for each direction and mix, were saved through the dialog and opened in PowerPoint, with 10 stops of the right colors in the shape and in the background of the second slide. With one of them, the shape keeps its colors pasted in another presentation, and also inserted in another theme; with two, Format Painter takes the gradient. Two were looked at in LibreOffice, and look right.

Tried again later, with the diagonal at 45°: the eight open in PowerPoint without a repair message; the shape and the background of the second slide differ from the app by 3 of 255 at most in each channel, compared at 640 points each; Format Shape shows the 10 stops; and the eight shapes keep their colors when they are pasted in another presentation.

Not from Coloryard, and not explained: in this virtual machine PowerPoint sometimes pastes the shape as a picture, also a shape of its own. Copying it again works.

## Done: tests on Wayland up to 0.20.0

By Claude on 2026-12-25, with `tools/wayland.sh`, in Plasma and GNOME, at 100 % unless noted, and with the export of a gradient to PowerPoint, which came in 0.21.0. Two things were changed in the app, the diagonal and the monitor of the eyedropper. In both, unless noted:

- **Gradient of a palette:** opening it, and going back with Esc to the same place. In Plasma at 150 %, in Spanish, also from the dark version and with the button of the bar.
- **Gradient:** the view fits without a scroll bar, in English in Plasma and in Spanish in GNOME. The eyedropper gives the exact color in **From** and **To**. Copying a step, all of them and the CSS, and **Contrast** keeping its colors, only in Plasma.
- **Gradient to PowerPoint:** the eight combinations of direction and mix are saved through the dialog. Those of Plasma, opened in LibreOffice, look as in the app, except for the diagonal, fixed later.
- **Panel beside a color:** it opens at one side when it does not fit below, and in a very low window the page scrolls. Its first opening may take more than a second to show, as **Export…** does, without a graphics card.
- **Left from 0.18.0:** an image without a background in the dark mockups. The dark `.oxt` installs with `unopkg`. In GNOME, dragging the area, the hue and a slider of the color picker.

**Fixed: the diagonal**, approved by the maintainer. The app drew it with `to bottom right`, whose angle depends on the shape, and the presentation at 45°, so they differed in a wide shape. Now the app and the CSS have 45° too (`135deg`), which stays the same when the shape is stretched. Working out the angle of each shape was discarded for that reason, and `scaled="1"` because LibreOffice ignores it. Checked in Plasma and GNOME, and a test compares both angles.

**Fixed: the eyedropper with two monitors**, approved by the maintainer. The app looked for the main monitor, but on Wayland tinyjs marks none, so the magnifier opened on the first one of the list. Now it opens on the one where the app is, from `getState().screenId`, which works in tinyjs 0.83.1 but is not in its documentation; without it, the main monitor or the first one, as before. To pick from another monitor, the app has to be moved there first. Checked with two simulated monitors in Plasma and GNOME, moving the app from one to the other between picks: 6 of 6 picks exact, pixel by pixel, at the same scale, and 8 of 8, over squares of 40 units, with one monitor at 100 % and the other at 150 % (133 % in GNOME).

Found, and not fixed:

- **Dark theme of the system:** in GNOME the app follows the theme `Yaru-dark`, but not `color-scheme` alone. In Plasma it did not follow Breeze Dark, but that session does not have all of Plasma, so it proves nothing.

Not tried: real monitors. PowerPoint and Windows were tried apart, see 0.19.0 to 0.21.0.

## Done: the gradient of a palette (0.20.0)

Design approved by the maintainer on 2026-12-25. A **Gradient** button beside **Export…**, in the colors of a palette or a proposal, opens **Colors › Gradient** from its main color to its accent, those of the version on show, light or dark. The direction, the mix and the steps stay as they were, and so does **Contrast**. The palette does not change.

A bar at the top, like the one for choosing a color, says which palette it is and goes back to it, at the same height of the page; Esc does too. It stays while the person moves inside **Colors**, and goes away on leaving for **Palettes** or **My palettes**.

Checked with `tools/offscreen.sh` on X11: going and coming back by mouse, Enter and Esc, both languages, the dark version, a page 946 px wide, and a saved palette with a long name at 120 DPI. Wayland was tried later, see above.

**Windows 11, on 2026-12-25**, in the real window at 100 %, in Spanish, with nothing to fix: opening it from the light and the dark version, by mouse and with Enter; coming back with the button and Esc, to the same place and version; and the bar, which stays inside **Colors** and goes away on leaving.

## Done: gradients (0.19.0)

Design approved by the maintainer on 2026-12-25, after trying a sketch. A **Gradient** view in **Colors**, beside **Contrast** (`gradient-view.js`, with the colors worked out in `engine/gradient.js`):

- **Two colors**, with the same fields as **Contrast** (`color-pair.js`). The second one is suggested the first time: a neighboring hue, clearly lighter or darker.
- **Four directions and two mixes.** **Soft**, the first one, mixes in Oklab, so far hues pass near gray; **Vivid** goes around the wheel of OKLCH, so blue and yellow pass through green. The button of each mix shows how the two colors look with it, and a text says when both look almost the same, as between neighboring hues.
- **Steps**, from 3 to 9, both ends included. A click copies one, as choosing it would change the gradient; all of them and the CSS are copied too. The CSS says `in oklab` or `in oklch`, which old browsers do not understand.
- **Contrast and Gradient keep their colors apart**, asked for by the maintainer: before, the picker changed the chosen color of both. Each one opens as it was left, and the picker takes its chosen color. A color chosen in the other views goes in as **Text** or **From**. While a color is being chosen for a palette, the picker does not change with the tab.
- **The border of a chosen button** was uneven at 125 %, as in 0.18.1. It is now an outline in every button that shows what is chosen: directions, mixes, RGB / HSL / OKLCH and the numbered colors of an image or a file.

Checked with `tools/offscreen.sh` on X11: both languages, at 96 and 120 DPI, the borders at 144 too, the dark theme, and copying. At 946 px wide the tabs take two lines and the view scrolls. Not tried: the border of the numbered colors. Wayland was tried later, see above.

**Windows 11, on 2026-12-25**, in the real window at 100 %, with nothing to fix: both mixes in the four directions, 3, 5 and 9 steps, copying a step, all of them and the CSS, **Contrast** keeping its colors, the keyboard, the dark theme, both languages, and the eyedropper for **To**, exact in 4 of 4 points. It fits with no scroll bar, also from 125 to 200 %, simulated in WebView2. Once, `tinyjs dev` reloaded the page by itself while the eyedropper was tried; it did not happen again and is not explained.

Left for later: three or more colors, and exporting to SVG. The button in a palette came in 0.20.0, and exporting to PowerPoint in 0.21.0.

## Done: the color panel and the border of the chosen color (0.18.1)

Three details seen by the maintainer in the window, at 120 DPI (125 %):

- **Contrast:** the thick border of the chosen color was cut at the left by the part that scrolls, which now leaves room around it. The outline of the focus, in **Codes** too, had the same problem.
- **The same border** was 3 pixels thick on some sides and 2 on others: it was a shadow, whose thickness is not rounded to whole pixels. It is now an outline, also on the color whose panel is open. Measured at 100, 125 and 150 %: equal on the four sides.
- **Panel beside a color:** where it does not fit below or above, it opens at one side, so the page does not move. The page only scrolls when no side has room, as in a very low window.

Checked with `tools/offscreen.sh` on X11, in English and in the light theme. On Windows 11, on 2026-12-25 at 100 %, the panel opens whole inside the window from the three colors of a palette. Not tried: the dark theme. On Wayland, the panel was tried later, see above.

## Done: dark palettes (0.18.0)

Design approved by the maintainer on 2026-12-25, after looking at a prototype. The dark version comes from the finished light one, `{ roles, charts }`, so palettes already saved get one too and their light version does not change.

1. [x] **Engine** (`src/frontend/engine/dark.js`) and `npm run preview`. The text of the light version is the background when it is dark enough; if not, a nearly black one with its tint. Cards are a little lighter. The main color and the accent are kept when they can be seen, and made lighter if not. Each chart series keeps its place and its hue, and changes only its lightness; the hue turns up to 24° if that is not enough.
2. [x] **Window:** a **Light / Dark** switch at the end of the title line of the palette view, for the three mockups and the list of colors at once. It keeps its choice while the app is open. Adjustments are made on the light version, a hint says so, and the dark one follows. The cards of the proposals and of **My palettes** stay light. The library file also keeps the dark version of each palette (`result.dark`), so that a later engine does not change it; palettes saved before get one when they are read, and older versions of the app ignore it.
3. [x] **Exports:** CSS, Tailwind and tokens have both versions, whichever is in view. In CSS the dark one applies when the system asks for it, or with `data-theme="dark"` on the `html` element; `data-theme="light"` keeps it light. The tokens have it in a group `dark`. The other formats hold only one version, so they have the one in view, with “Dark” in the name. In PowerPoint, the dark version puts the background in Dark 1 and the master maps the text to Light 1, as the dark themes of Office do.

Step 2 was checked with `tools/offscreen.sh` on X11 at 96 DPI: the switch in both languages, by mouse and by keyboard; adjusting in the dark version; saving, and opening the palette in the dark after a restart; an image with transparency; and the dark theme of the app. Not tried: Windows, Wayland and other scales; all three were tried later, see below. An image keeps its own colors, so a dark logo without a background is hard to see on the dark version.

Step 3 was checked the same way: the Export window in both languages, and files saved from the dark version in Spanish. Besides, the presentation opened in LibreOffice, the CSS in Firefox with both values of `data-theme`, and the theme built with Tailwind 4. Fixed on the way: the outline of the squares in the presentation was white instead of gray.

**Windows 11 and PowerPoint, on 2026-12-25**, in the real window, driven from inside the page:

- The switch in 30 proposals, from five sets of colors: every text of the three mockups has a contrast of 4.5 or more in both versions. Adjusting in the dark, undoing, renaming, and opening the palette again after a restart; a palette saved before 0.18.0; and both languages. The eight formats are exported from both versions; the `.gpl`, `.ase` and `.json` are read again, and the CSS follows the system and `data-theme` in Edge.
- PowerPoint opens the dark presentation. With its theme applied to another one, titles, lists, a chart, a table and a shape read well on the dark background.
- **Corrected: the text of new shapes in PowerPoint.** It was Light 1 on the first accent, below a contrast of 3 in 36 of 72 dark proposals and in 30 of 72 light ones. Now the theme has a default shape (`objectDefaults`), whose text is Light 1 if it reads and, if not, Light 1 or Dark 1, the one that reads better: 3.66 at least in those light proposals and 3.94 in the dark ones. About half are still under 4.5, as the accent is a chart color and neither of the two reads better on it. Checked in PowerPoint with four palettes, in the exported file and with its theme applied to a new one. Shapes drawn before the theme is applied, and the headings of tables, keep Light 1.
- **Corrected: the switch in a narrow page.** At 175 % it went under the name, at the left. The name field is now narrower when the room is short, so it stays on the line up to 175 %; at 200 % it goes under it, at the right. Checked at 100, 125, 150, 175 and 200 %, simulated in WebView2.

Tried later on the same day, at 100 %, with nothing to fix: the switch with the arrow keys, the save dialog with the six formats that are saved, copying CSS and Tailwind, an image in the dark mockups, with and without a background, and the dark `.oxt`, installed in LibreOffice with `unopkg`.

Not tried: on Windows, opening the dark `.oxt` by a double click, and the scale of the system itself.

**Wayland, on 2026-12-25**, with `tools/wayland.sh`, in Plasma and GNOME, in English at 100 % unless noted. Files and dark palettes, with nothing changed in the app:

- **Files, through the dialog:** 12 of them, `site.css`, five of Office (one of 14 MB), a document without colors, and `.gpl`, `.ase`, `.soc` and `.json`. The colors chosen are those that the engine gives outside the window, and the notices show. A damaged file, an empty one, and made-up headers of a protected and of an old one give their message and keep what was there. A `.pptx` and an `.ase` were dragged from Dolphin and from Nautilus. Pasting the text of a style sheet, only in Plasma.
- **Not explained:** in GNOME, once, `complex.pptx` chosen after `site.css` did not load and gave no message. It did not happen again in 20 more changes of file, five of them that same one. It may be a simulated key or click that was lost.
- **Dark palettes:** the switch by mouse; saving an adjusted palette and opening it in the dark after a restart; the dark theme of the app; and the six files saved from the dark version. The `.gpl`, `.ase` and `.json` are read again, and LibreOffice shows the `.pptx` dark. The keyboard and undoing, only in GNOME; copying CSS and Tailwind, only in Plasma.
- **At 150 %:** in Plasma, in Spanish, the dark palette and the **Export…** window fit. The first opening of that window took more than a second, in GNOME too, but these sessions draw without the graphics card.

What was left on Wayland was tried later, see “Tests on Wayland up to 0.20.0”.

Left for later: changing a color only in the dark version.

## Done: palette files (0.17.0)

Design approved by the maintainer on 2026-12-25. **From a file** also takes the palettes of other programs (`src/frontend/engine/palette-file.js`), told apart by what they hold: `.gpl` of GIMP, Inkscape and Krita, `.ase` of Adobe programs and Affinity, `.soc` of LibreOffice, and design tokens in `.json`, in the format of the Design Tokens Community Group and in the older one with `value` and `type`.

- **Colors found:** in the order of the file, with their names, and only exact repeats joined, as near shades are there on purpose. Up to 1,000, with a notice when there are more. Translucent colors are left out. CMYK colors are shown as printed on coated paper, with the formula of pdf.js (`cmyk.js`, Apache 2.0), and a notice that they are approximate. Against 120 colors of Illustrator, the typical difference in Oklab is 0.018; with the plain conversion, which the Colors tool keeps because it works both ways, it was 0.067.
- **Choice:** up to five colors are all taken, in their order. Of more, those named as the main ones, in English or Spanish (primary, brand, secondary, accent…), and no other vivid color; or else up to three vivid ones as different from each other as they can be, with a notice that says that the palette does not tell. Then the background and the text, by name or else the grayest ones. Color 1 leads, as with the other files.
- **An exported palette is not recovered as it was:** its main colors are the start of new proposals. **My palettes** is for that.
- **Limit** of 5 MB, with the message of style sheets, now the same for both.

Checked outside the window with the 48 palettes of GIMP 3.0 and LibreOffice installed on Linux, and with what Coloryard exports to `.gpl`, `.ase` and `.json`. Checked with `tools/offscreen.sh` on X11 at 96 DPI, through the file dialog: in English, those three files and `Tango.gpl`, with a tooltip; in Spanish, a made-up `.ase` in CMYK and `freecolour-hlc.soc`, with 1,032 colors.

Then with the 40 `.ase` files of <https://github.com/mhulse/swatches>, made for Illustrator and not kept here: all are read, and in the 37 in RGB with a list of their colors beside them, all 3,583 match. A name that only repeats the code of the color is not shown.

Checked on Windows 11 on 2026-12-25, in the real window at 100 %, with 29 files in both languages, given to the page as if chosen, dropped and pasted: what Coloryard exports, the 8 palettes of LibreOffice, `Tango.gpl`, two of those `.ase`, one in CMYK, tokens written as Tokens Studio and Style Dictionary do, damaged, empty and too large files, and `site.css`. Two things were corrected: tokens with neither `type` nor `$type` in a group named `color` or `colors` were not found, and short references, such as `{teal}` for `global.teal`, were not followed, so the main color could be missed. A short reference that fits several tokens is left out.

Not tried: an `.ase` saved by Affinity, tokens saved by other tools (those above were written by hand), and on Windows other scales. The file dialog, with 7 files of the three kinds, and dragging a `.pptx`, an `.ase` and an image from the Explorer were tried there on 2026-12-25, with nothing to fix. Wayland was tried later, see 0.18.0. Left for later: `.aco`, `.kpl` and `.oxt`.

## Done: palettes from Office files (0.16.0)

Design approved by the maintainer on 2026-12-25, after `experiments/office-theme/`, which was tried on Windows and Linux with files saved by Microsoft Office. **From a file** also takes PowerPoint, Word and Excel files, their templates and `.thmx` themes.

- **Reading** (`src/frontend/engine/office/`): the colors really used in fills, text, lines, tables, charts and SmartArt, given directly or through the theme and seen with their shade, the most important first. The README of the experiment says how they are counted and what is not read, such as pictures. Unlike there, the highlighter weighs less than the text, as it marks a review more often than a design (decided with the maintainer).
- **Choice** (`src/frontend/engine/found.js`, shared with style sheets): up to three vivid colors that look different, with one shade of each theme color; black and white do not compete with them. Then a background and a text color, when they are colors of their own.
- **A document without vivid colors** gives those of its theme, with a notice. Another one says when it is a standard theme of Office or LibreOffice, which nobody chose.
- **Files that cannot be read:** those with a password and those of old versions (`.ppt`, `.doc`, `.xls`) get a message that says what to do.
- **Removing a color**, asked for by the maintainer: in **From a file** and **From an image**, each numbered color has the **×** of **From colors** (`src/frontend/numbered-colors.js`). The last one cannot be removed.
- **Limits**, approved by the maintainer after measuring extreme files. The size of an Office file on disk hardly matters, as only the parts with colors are read: up to 8 MB of each and 40 MB in all, unpacked, with a notice when something is left out. What took long was many different colors, so only the 1,000 most used are compared with each other (`found.js`): a style sheet of 1 MB with a different color in every rule goes from 39 s to 0.4 s. A style sheet of more than 5 MB is refused with a message; one just below takes 1.5 to 1.8 s. Measured with Node, not in the window. Images have no limit of their own and were not measured.

Checked with `tools/offscreen.sh` on X11 at 96 DPI, through the file dialog: a presentation in English, with the tooltips and the detail of **Faithful**; in Spanish, a document without colors and a file with the header of a protected one; and `site.css`, as before. Removing colors was tried with a presentation, down to one color, and with an image.

The limits, the same way, in both languages: a style sheet of 1 MB with thousands of colors, and one of 5.5 MB with its message; pasting the text of the large one and of `site.css`, in English.

Then checked by the maintainer on Windows, on 2026-12-25, with nothing to fix, before the limits were added: dragging and pasting a file, a new document with its notice, the messages for a password and for an old version, removing colors, and `sample4.docx`.

Wayland was tried later, see 0.18.0. The limits were tried on Windows on 2026-12-25, in the window: style sheets of 1 and 4.9 MB, with a different color in almost every rule, take 0.4 and 1.2 s, and one of 5.1 MB gives its message; presentations with a part of 10 MB, and with 60 MB in all, unpacked, take less than 0.7 s and give the notice. Not tried: removing a color with only the keyboard. Left for later: counting the area of each shape.

## Done: tests and fixes on Wayland (0.15.3)

Found and checked by Claude on 2026-12-24 in the real app, with simulated clicks and keys, in invisible sessions of KDE Plasma 6.6 and GNOME 50, each with its real portal and one monitor. The maintainer approved both fixes, both for Plasma:

- **A no the first time:** the app said that it could not capture the screen, without **Ask again**, because Plasma answers a no with the code of a failure. **Fixed** in `src/backend/portal.js`: after a failure, it checks whether the desktop remembers a no. Checked in Plasma and GNOME, in English.
- **Black at the bottom edge:** in 7 of 20 screenshots, the portal left up to two of the last rows partly transparent, and they were picked as black. **Fixed** in `src/frontend/gaps.js`: those pixels take the color of the one above. Checked in Plasma at 100 %: 27 clicks on the last row, 9 of them in a gap, all as expected. Not tried with a scale, nor again in GNOME, on X11 or on Windows.

With nothing to fix, in Plasma:

- **Window:** **Codes**, **Combinations** and **Contrast** fit without a scroll bar at 100 %, in English, and at 150 %, in Spanish. The **Choosing** bar fits in the top bar, looked at in English at 100 %.
- **Eyedropper**, over a background where every pixel has a color of its own, nine clicks at each scale: exact at 100 %, except for one click in a gap like those above; at 150 and 200 % the four corners are reached and the others are at most 1 px from the pointer. The permission is asked for only once, Esc cancels, and no screenshot is left behind.
- **Images and style sheets:** the six formats, `transparent.png` and `site.css` through the file dialog, and an image and `site.css` dragged from Dolphin, also onto the wrong tab. Pasting an image, a file copied in Dolphin and text copied in KWrite.
- **Color picker:** the area, the hue and a slider, dragged; in the panel, **Cancel**, **OK**, Esc and **Choose with the full tool**.
- **Export:** the window fits in both languages, the six files are saved with the name of the palette, and CSS and Tailwind are copied. LibreOffice opens the `.pptx` and installs the `.oxt`.

In GNOME: the window, the three views and **Export…** fit at 150 %, in Spanish. The eyedropper is exact at 100 %, in seven clicks, and at 150 % it reaches the four corners, with the others at most 1 px away.

Known limits, from the portal of Plasma: the arrow of the mouse is drawn in the frozen image and hides the colors under it (seen by the maintainer too, near the eyedropper button), and without the folder of pictures of the person (`~/Pictures`) the capture fails even with permission.

Not tried: several monitors, **Use this color**, replacing a color found, and the colors of states of `site.css`; in GNOME, also the color picker; style sheets and saving files were tried there later, see 0.18.0. In GNOME the first simulated click after opening a window was lost, also in a window that is not of Coloryard; by hand it works, see below.

Then checked by the maintainer by hand in GNOME, on 2026-12-24: the first click after opening the window works, and so do dragging an image and copying and pasting one. The eyedropper works well, but GNOME is where it takes longest to open.

**Speed in GNOME**, measured by the maintainer on 2026-12-24 with `experiments/eyedropper-speed/`, in an Ubuntu 26.04 virtual machine that seems to draw without a graphics card, at 1920×1080 and 100 %, ten openings with the permission already given:

- The usual opening takes 1.25 s (median), and 0.87 s of it is the screenshot that GNOME takes, out of reach of Coloryard. The first took 2.14 s, and the one after 70 s without use, when the window has to be made again, 1.75 s.
- **Changed after 0.15.3, published in 0.16.0:** the wait for the desktop to tell where the pointer is goes from 500 to 250 ms at most. It only ran out in the first opening; in the other nine the answer took 61 to 109 ms. If it comes later, the magnifier starts in the middle and moves to the pointer. Tried by the maintainer by hand in GNOME and KDE Plasma on 2026-12-24: only the first opening, and only with the mouse still, starts in the middle, as it already could with 500 ms; moving the mouse, and in every later opening, the magnifier is at the pointer. Left as it is.
- Left as they are: closing the hidden window after a minute, as it takes about 100 MB, and the 80 ms to hide the main window, or it would be in the picture.

## Done: the brand color of a style sheet leads (0.15.2)

Approved by the maintainer on 2026-12-24, after comparing the six proposals of `site.css` before and after. The app chose the primary color by how much it stands out, so the brand color of a sheet could end up as an accent or a chart color: with `site.css`, the purple `#7b2cbf` instead of the green `#0b6e4f`.

- Only in **From a file**, color 1, the vivid one that the site uses most, is the primary in all six proposals, through the option `parts` of `buildSystem`. If the person changes color 1, the new one leads.
- **Exception:** a color of OKLCH lightness 0.88 or more, or a gray, does not lead, and the primary is chosen as before. Of 37 style sheets of the system with different palettes, three had a highlight yellow as the most used color. A brand yellow such as `#ffcc00` still leads; a lighter one does not.
- Accent, background and text are chosen as before. Colors and images are as before too: in an image, color 1 covers the most area, often the background of a logo.

Checked with `tools/offscreen.sh` on X11 at 96 DPI, in English: `site.css` through the file dialog, the detail of **Faithful**, changing color 1 to the red, saving the palette, and the same five colors in **From colors**, which still give the purple. The exception for light colors is covered by the tests, not looked at in the app. Not tried on Windows nor on Wayland.

## Done: fixes for a large scale on Windows (0.15.1)

Found and checked by Claude on 2026-12-24 in the real app, in the Windows 11 virtual machine, with simulated clicks and keys. At 100 %, with nothing to fix:

- **Style sheets:** `site.css`, through the button and pasting its text, gives the 9 colors, the 5 chosen and the colors of states expected. Replacing a color and choosing them again work.
- **Images:** WebP, GIF and BMP through the button.
- **Panel beside a color:** the area, the hue and a slider of RGB, dragged; **Cancel**, **OK**, Esc without changes, **Choose with the full tool** and **Use this color**.
- **Export:** the window fits in both languages, the six files are saved with the name of the palette, and CSS and Tailwind are copied. PowerPoint opens the `.pptx` with the right theme colors. The `.oxt` was tried later; see below.

And at 175 %, on the same screen of 1680×1050 pixels, in Spanish:

- **Window:** it opens in all the free part of the screen, with a page of 946×515. The proposals go two in a row, the four views of **Colors** scroll, and the **Choosing** bar takes a row of its own. Nothing else is cut.
- **Eyedropper:** the screen is shown at its true size, nine clicks out of nine picked a color, in the four corners too, and Esc cancels. The picked pixel is at most 1 px from the pointer, but the last two columns could not be reached with the mouse. **Fixed:** the page takes itself for 961 positions wide, one more than there are, so they are now counted from the size of the image (`positionsAlong` in `src/frontend/pointer.js`). Tried again in the app: the exact pixel at 100 %, and at 175 % the last column and the four corners, with the others at most 1 px away.
- **Lighter and darker**, in **Combinations:** the codes were cut. **Fixed:** they go six in a row where eleven do not fit, at any scale. Checked in the app at 175 %, and at 100 % with a page of 946×515, and in Edge at six widths from 616 to 1156 px.
- **Panel beside a color:** it is taller than the page, so **Cancel** and **OK** are below the edge, within reach of the wheel. Left as it is: it only happens on very low screens.
- **Export:** the window is taller than the page and scrolls inside, down to **Close**.
- **In English:** the **Combinations** view fits as in Spanish. In both, the longest names of the combinations touch the first color.

Then checked by the maintainer on Windows, on 2026-12-24, with nothing to fix: dragging an image from Chrome, and pasting one copied there, with the keyboard and from the menu; dragging a style sheet onto **From a file**, and onto **From an image**, which takes it to **From a file**. Opening the `.oxt` of a faithful palette installs it in LibreOffice, and it shows in the color picker there.

The eyedropper was then checked on Linux X11 with `tools/offscreen.sh`, on 2026-12-24, over a background where the color of each pixel tells its position, at 96, 120, 144 and 168 DPI and with `GDK_SCALE=2`, nine clicks each: the four corners are exact at every scale; the other pixels are exact at 96 DPI and at most 1 px from the pointer above it. Not tried on Wayland.

## Done: palettes from a style sheet (0.15.0)

Asked for by the maintainer on 2026-12-24, and approved after trying it with the style sheet of a real site, whose faithful proposal came out very close to the site itself.

- **Reading** (`src/frontend/engine/stylesheet.js`): CSS, SCSS and LESS, also minified. Colors in HEX, `rgb()`, `hsl()`, `oklch()` and CSS names, and variables (`--x`, `$x`, `@x`) followed to their color. What counts is where and how often a color is used: backgrounds more than text, text more than borders and shadows; a variable that is only defined counts little, and one named as a brand color (`primary`, `brand`, `accent`…) counts double. Comments, strings, `url()` and translucent colors are left out, and so are dark themes (`prefers-color-scheme: dark`, `[data-theme="dark"]`, `.dark`), which would take the place of the light one. Colors that can hardly be told apart count as one. Up to three vivid colors are chosen, different from each other, and then a page background and a text color when they are not plain white and black.
- **From a file**, a third way to start: drop, choose or paste a sheet. The panel shows every color found, the most used first, and the chosen ones numbered, as with an image; any of them can be replaced. A dropped file goes to the image or to the sheet by its kind. `image-input.js` became `file-input.js`.
- **The faithful proposal** of a sheet takes more of its colors (the `found` option of `buildSystem`): the colors of states, from variables named `success`, `warning`, `danger`, `error` and the like when their hue suits, and the chart series, from its other vivid colors, each of a hue of its own, without pale backgrounds, and the states last. Contrast is still corrected where needed. Adjustments move them like the palette, and saved palettes keep them.

Checked with `tools/offscreen.sh` on X11 at 96 DPI, in English and Spanish: pasting a sheet copied inside the app, choosing a real file through the file dialog (60 colors), replacing a color, and the detail of the faithful proposal. Real sheets of the system (Transmission, Greybird, Yaru, doxygen, gitweb, CUPS, LibreOffice help) read in 2 to 70 ms. Not tried: dropping a file, pasting text copied in another program, the dark theme and Wayland. `color-mix()` and `light-dark()` are not read.

## Done: a sheet of the colors in SVG (0.14.0)

Asked for by the maintainer on 2026-12-24, and approved after looking at it. A **Color sheet** row in the Export window, under Design programs, saves an image 1200 px wide, painted with the background and text colors of the palette: its name, then the 11 roles and the 6 chart colors, six in a row, each with its name in the language of the interface, HEX and RGB. See `src/frontend/engine/sheet.js`. The rows of the window are closer, so that it still fits the default window, with about 32 px to spare above and below.

Checked with `tools/offscreen.sh` on X11 at 96 DPI, in English and Spanish: the window, and a sheet saved through the real dialog, which Inkscape draws as the app does. Texts use the fonts of the system. Not tried: inserting it in office programs, and very long names, which do not wrap.

## Done: more export formats (0.13.0)

Asked for by the maintainer on 2026-12-24, who approved each step and looked at the Colors tool and the Export window. Checked with `tools/offscreen.sh` on X11 at 96 DPI, in English and Spanish.

- **Colors tool:** when the picker fits, the tool fills the window and the page does not move, so the margins and rounded corners around it stay in view; only the list of **Colors by name** scrolls, inside. In short windows the whole page scrolls, as before. The select of the list is as tall as the search box beside it, so the last row of colors in view shows whole. The tool must keep fitting the default window with no scroll bar, a rule for every change from now on.
- **Export window:** one **Export…** button replaces **Copy all as CSS** and **Export to PowerPoint**. The formats are grouped by use, each with a line that says what it is for and its file type:
  - Presentations: PowerPoint (`.pptx`), as before; LibreOffice (`.oxt`), an extension that LibreOffice offers to install, with the 17 colors of the list in its own palette format, for the color menus of Writer, Calc, Impress and Draw. Exported again, a palette replaces the one installed.
  - Design programs: GIMP, Inkscape and Krita (`.gpl`); Adobe and Affinity (`.ase`), both with the 17 colors of the list and their names in the language of the interface.
  - Websites and applications: CSS and a Tailwind 4 theme (`@theme`), copied; design tokens in the format of the Design Tokens Community Group (`.json`). All three with every role and chart color, not the scales, which saved palettes do not keep.
- **Fix:** exporting to PowerPoint a palette opened from **My palettes** after a restart failed before the save dialog, because Dark 2 of the theme came from a scale. It now comes from the text on soft main, the same color in 2400 palettes tried.

Tried in other programs, with temporary profiles: GIMP 3.2 loads the `.gpl` with its names and exact colors. LibreOffice 26.2 shows the `.oxt` palette in Writer and Draw, installed with `unopkg`, and also reads `.ase`; it reads `.gpl` as Latin-1, so accents break there. Not tried: Inkscape, Krita, Adobe, Affinity, Tailwind and Style Dictionary with the real files, and Wayland. The `.oxt` was opened on Windows later; see 0.15.1.

Left out, after `experiments/libreoffice-oxt/`: installing the palette as a document theme of LibreOffice. An extension cannot add themes; the file only works copied into the profile of LibreOffice, and Coloryard should not write into another program's folders. The `.pptx` already opens in Impress with its theme.

## Done: soft edges for logos in the examples (0.12.2)

Seen by the maintainer on 2026-12-21, fixed on 2026-12-24 and approved by the maintainer after looking at it. Checked too with `tools/offscreen.sh` at 96 DPI, with a logo of 1600×900, enlarging the edges before and after; the proposals, the open palette, the small logo of the application mockup and **Remove the background** look right. High DPI, the dark theme, Windows and Wayland have not been tried.

- **Cause:** WebKitGTK does not mix pixels when it makes a picture smaller in a canvas, with `drawImage` or with CSS: it skips them, and edges come out in steps. The thumbnail looked right because it is an image, not a canvas.
- **Fix:** `src/frontend/engine/shrink.js` makes pictures smaller by averaging the pixels that each new pixel covers, weighted by their opacity. Each logo in the mockups is drawn again, once it is on the page, with one pixel for each pixel of the screen; the copies are kept for each width, so moving a slider does no more work than before.

## Done: fixes for Windows (0.12.1)

Found and checked by Claude on 2026-12-23 in the real app, in the Windows 11 virtual machine, with simulated clicks and keys. Then checked on Linux X11 at 96 DPI with `tools/offscreen.sh`, with nothing to fix: **Codes**, **Combinations** and **Contrast** fit without a scroll bar, in English and Spanish and with a full row of recent colors; the website example in English takes two lines; and after the file dialog of **Choose an image**, cancelled or with a file, Ctrl+V reaches the page and the log shows no errors. Pasting a copied picture was not tried on Linux, and the maintainer has not looked at it on their screen yet.

- **Colors:** **Codes**, **Combinations** and **Contrast** had a scroll bar for 1 px at 100 %. The example in **Contrast** has 4 px less above and below, so they fit with about 3 px to spare, and about 5 at 125 %, in both languages and with a full row of recent colors.
- **Website example, in English:** a shorter text, because its link went to a third line and the card almost touched the bottom.
- **Focus:** when the file dialog of **Choose an image** closed, with or without a file, the page did not get the keys until it was clicked, so Ctrl+V did nothing. Fixed in `src/backend/windows.js`. The dialog to save a PowerPoint file comes from tinyjs and does not have the problem.

Checked too, at 125 %, with nothing to fix:

- **At 150 %**, on a screen of 1680×1050 pixels, the window does not fit at its full size and opens in all the free part of the screen. The Colors tab is then about 97 px too tall and scrolls; the proposals go two in a row. Nothing is cut, in English and Spanish.
- **Color picker**, at 150 %: every slider of RGB, HSL and OKLCH, the hue and the area, dragged with the mouse, stay within 1 px of the pointer, and the numbers, the codes and the color agree. The arrow keys, Home, End and written numbers work too. The same controls in the panel beside a color have not been tried.

- **Images:** the button, dropping and pasting a file, with PNG, JPG and SVG, and pasting a copied picture and a screenshot, give the right colors.
- **Eyedropper:** it shows the screen at its true size, pixel by pixel. The same at 150 %, checked with the pointer moving. The picked pixel is at most 1 px from the pointer in each direction, and exact on the edges; only when the pointer has not moved since the magnifier opened, the last row and column may stay 1 px short.

Then checked by the maintainer, separately at each scale, with nothing to fix: dragging a file from File Explorer on Windows and from Thunar on Linux X11, and pasting a picture copied in Firefox and in Edge. Pasting from Chrome was tried later; see 0.15.1.

## Done: a tidier palette view (0.12.0)

Asked for and looked at step by step by the maintainer on 2026-12-23, in light and dark themes, and checked with `tools/offscreen.sh` on X11 at 96 DPI, in English and Spanish. The mockups with an image have not been looked at.

- **Title line:** **Back**, the name, what the palette is and **Save** share one line; what it is goes under them when the room is short.
- **Colors:** lower role colors, and the six chart colors on one row with their number and code under the color. The list starts level with the slide box, at the top of **Copy all as CSS**, and ends close to its bottom.
- **Mockups:** 380 px tall instead of 310 (550 with an image); those on the proposal cards keep their size. The website has search and account icons, more room around its hero, which stays on the page background, a cookie notice and a **Need help?** button floating at the bottom. The application has a window title bar, check boxes in its table, radio buttons for the period, a switch to email the customer and **Settings** at the bottom of its side bar. The slide has a fourth point and taller bars.
- **Plan:** dark palettes, with a **Light / Dark** switch in the palette view, under “Later”.

## Done: no scrolling while a color is chosen (0.11.1)

Seen by the maintainer on 2026-12-23 at 120 DPI, and checked with `tools/offscreen.sh` on X11 at 96 DPI, in English and Spanish. Not yet looked at by the maintainer at 120 DPI.

- **Choosing bar:** the bar that says which color is being chosen for another view is now in the top bar, between the menu and the settings button, so **Codes**, **Combinations** and **Contrast** fit the default window while a color is chosen too. A long name is cut short with an ellipsis; in a window narrower than 1000 px the bar goes to a row of its own.
- **Color panel:** below its color, the panel may come as close as 4 px to the bottom of the window before the page scrolls, instead of 12 px. In the default window, with recent colors, **Palettes** no longer moves up 3 px when **Color 1** is clicked.

## Done: real tabs and a compact Combinations view (0.11.0)

Asked for and looked at step by step by the maintainer on 2026-12-22, checked with `tools/offscreen.sh` on X11 in English and Spanish, and by the maintainer at 120 DPI in dark mode.

- **Tabs:** the views of **Colors** and **From colors** / **From an image** in **Palettes** were buttons; they are now tabs, marked as such for screen readers. The chosen one is bold and underlined; under the pointer a gray line shows. The arrows, Home and End move between them, as in any program: `createTabs` in `src/frontend/dom.js`.
- **Combinations:** fits the default window without scrolling. Each combination is one row: name and description, its colors and a shorter **Create palettes** button. The tones title lines up with **Recent**. While a color is chosen for another view, the bar on top makes it scroll.
- **Same height:** **Codes**, **Combinations** and **Contrast** share one place, and the views not on show only become invisible, so the panel keeps the height of the tallest and does not jump when the tab changes. **Colors by name** stays apart, as a long list.
- **Margins:** the bottom margin of the page equals the top one, 20 px.

## Done: fixes for high DPI (0.10.1)

Found by the maintainer on 2026-12-22 on a laptop with XFCE at 120 DPI, and checked with `tools/offscreen.sh` on X11 at 96 and 120 DPI, in English and Spanish.

- **Window:** on X11 above 96 DPI, WebKit enlarges the page but not the window, so 1180×720 gave the page only 944×576. The window now grows by the same factor when it opens, within the free part of its screen: 1475×900 at 120 DPI. See `src/frontend/window-size.js`.
- **Colors, in Spanish:** the hint and the two buttons of the left side took two lines each, so the **Codes** view needed a scroll bar even at 96 DPI. The left side takes 38 % of the width instead of 35 %.
- **Palettes:** above 96 DPI, WebKitGTK compares `@container` queries with the width before the enlargement, so three proposals went on a row where two fit, and the third was cut. The columns are counted in `app.js` instead.
- **Eyedropper:** the frozen screen was drawn 25 % too large at 120 DPI. The page now takes the enlargement from `devicePixelRatio` and the scale tinyjs knows, which the backend sends only on X11.
- **Contrast:** it fits the window without scrolling, even when the pair fails and the closest colors are suggested, with about 5 px to spare. Text and Background go on one row, and how color-blind people see the pair goes under the example, beside the results.

Not tried on Wayland or Windows.

## Done: a tidier window (0.10.0)

Asked for and looked at step by step by the maintainer on 2026-12-21 and 2026-12-22, each change checked with `tools/offscreen.sh` on X11.

- **Settings:** a window, behind a gear, with the language and the theme.
- **Main tabs:** **Palettes**, **Colors** and **My palettes**, with the number of saved palettes in a badge. The top bar is shorter and stays in view while the page scrolls under it.
- **Palettes:** start from colors or from an image, as two separate ways. The six proposals go in even rows of 6, 3, 2 or 1. The panel that changes a color has **Cancel** and **OK**.
- **Recent colors:** every one is kept. The last twelve fit on one row, and a link beside the heading shows all of them in a window, where the list can be cut. **Add to Recent** adds the color of the tool.
- **Colors:** the left side is the picker: code, eyedropper, picker, **Add to Recent**, **Create palettes** and the recent colors. The right side shows the color, its name and the closest CSS name on top, and below it, in tabs, codes, combinations, contrast or colors by name. The left side stays in view while the right one scrolls, when it fits in the height of the window; so do the color and the tabs. Below 900 px the two sides go one below the other. A scroll bar takes its width from the right side only.
- **Window:** it opens at 1180×720, to fit laptops of 1366×768, and the **Codes** view of the Colors tab fits it without scrolling, with the recent colors.
- **Still:** tabs, buttons and image colors keep their width when chosen, though their text turns bold.

Not tried on Wayland or Windows.

## Done: a color picker of our own (0.9.0)

Design approved by the maintainer on 2026-12-21. One picker in two places: a new tab, **Color**, which is a tool on its own, and a panel instead of the system picker, for the starting colors and those of **Adjust**, with only what is needed to choose and a link to the whole tool.

- **Choose:** area and hue, numeric fields, eyedropper, recent colors, keyboard.
- **Codes:** write or paste any and copy the one you need: HEX, RGB, HSL, OKLCH, C# (`Color.FromArgb`), XAML, Win32 (blue first) and CMYK, marked as approximate because the exact value depends on the printer.
- **Combinations:** complementary, split, neighbors, triad and four colors, and lighter and darker tones. They turn the hue in OKLCH, so they may differ from programs that use HSL. A click opens a color; a button takes the set to **Create**.
- **Contrast:** text and background with a real example, AA and AAA, a button for the closest readable color, and how color-blind people see it.
- **Names:** search in the 148 of CSS, those of .NET and the 16 classic ones of Windows; says whether a name is exact or the closest.
- **Left out:** transparency, since Coloryard works with solid colors; Pantone, a commercial catalog; and the system colors of Windows, which depend on the theme.

One commit per step; the maintainer looks at the app after steps 2, 3 and 4:

1. [x] Engine, with tests: `codes.js`, `named-colors.js`, `harmonies.js`, and the levels in `contrast.js`. The names were generated from the CSS specification and the source of .NET, which agree in all of their 141 common names. An eight digit code such as `#FF1F4E9E` is read as XAML, with a solid alpha first; it is CSS only when just the end is `FF`.
2. [x] The tab **Color**: picker, codes and names. `color-picker.js` has only the controls, to use them again in step 4. A gray keeps the last hue, so going through gray or black does not lose the color. Recent colors are those written, picked from the screen, chosen by name, copied or taken to **Create**, not each one the picker goes through. Tried by the maintainer on 2026-12-21: it works perfectly.
3. [x] Combinations and contrast, below the picker, in tabs beside the colors by name. In the contrast, one of the two colors is that of the picker and the other has its own code and eyedropper; a click on its swatch takes it to the picker. The opposite of a dark color is dark too, so that of a dark blue is brown and not orange unless **Brighter** is checked, approved by the maintainer on 2026-12-21: then the suggested colors are as vivid as their hue can be. Checked with `tools/offscreen.sh` on X11.
4. [x] The panel instead of the system picker: `color-popover.js`, the same for **Create** and **Adjust**. Each drag undoes in one go, as before. Esc or a click outside closes it and keeps the color. **Choose with the full tool** goes on in the tab **Color**, with a bar that stays in sight: **Use this color** and **Cancel**, or Esc, go back to the same place. Asked for by the maintainer, because there was no way back. Checked with `tools/offscreen.sh` on X11.
5. [x] The maintainer tried it on 2026-12-21 and closed the version.

A palette created by adjusting took its name from the first color that the drag went through, so a blue one could be called Gray. Now the name follows the color until the person lets go.

## Done: palettes from images (0.8.0)

**Palettes from images**, chosen by the maintainer on 2026-12-20. The maintainer approved the first half of the experiment, the algorithm, on 2026-12-21. The real logos and photos are in `../coloryard-pruebas`, only on that computer; they never go into the repository.

Proposed flow: the image is one more starting point, beside typing colors and the eyedropper. Coloryard finds up to five colors, puts them in the color fields, and the proposals update as they do today.

- A button **From an image** beside the eyedropper; also dragging an image onto the window, and pasting one with Ctrl+V, such as a logo copied from a web page.
- Below the fields, a thumbnail with numbered dots where each color was found. Clicking the image replaces the selected color, because on logos the algorithm may miss the important detail.
- Only the colors are kept, never the image.
- Formats: PNG, JPEG, WebP, GIF, BMP and SVG; many logos are SVG.

Algorithm as first proposed; the experiment changed some points, see its README. In the app it will be plain JavaScript in `src/frontend/engine/`, with tests:

1. Shrink the image to about 256 px a side, and ignore transparent pixels.
2. k-means in OKLab, as Material Color Utilities and okolors do, but seeded from a histogram instead of at random, so the same image always gives the same colors (Material does not: material-color-utilities issue 130).
3. Drop anti-aliasing blends: small groups that lie between two large ones.
4. Choose up to five: area counts, but a vivid color weighs more than its area (a small red in a logo matters more than a large gray); near duplicates go. A white background stays as a candidate, since the engine already chooses background and text.
5. On a logo of flat colors the result must be the exact HEX of the brand; tests can check it.

Unknowns: whether the page receives a dropped file or a pasted image directly (if not, tinyjs has `tiny.win.onDrop`, which gives paths, and `tiny.clipboard.read()`, which gives a temporary PNG); whether WebView2 on Windows decodes SVG this way; whether the colors from photos convince people who are not designers.

Experiment, in `experiments/image-palette/`:

1. The algorithm, in Node: logos with known colors made with ImageMagick (anti-aliased text, transparent background, a small colored detail), checked for exact HEX values, plus the maintainer's real images. It writes an HTML page with each image and its colors, to judge by eye.
   **Result (2026-12-21), in Node:** exact HEX values in the nine lossless test images, nearly exact in the JPEG, and at most 0.4 s per image. The maintainer approved the colors of the real images by eye.
2. Approved on 2026-12-21. The ways in, in a tinyjs window: button, drag and drop, paste, with several formats. Claude tries Linux X11 with `tools/offscreen.sh`; the maintainer tries Wayland and Windows.
   **Result (2026-12-21), Linux X11, on an invisible display:** the three work. The page gets the file only from the button; dropped and pasted images need tinyjs. Wayland and Windows are pending. See the README of the experiment.

Also approved on 2026-12-21, for the app: the image inside the previews, framed when it has a plain background and the page has another color, and a checkbox to make that background transparent. The colors are taken before, so the palette does not change.

**In the app, for 0.8.0.** Design approved by the maintainer on 2026-12-21, who cannot try Wayland and Windows for now: go on, and check both before calling the version tried there. Dropped and pasted images need the tinyjs route, as in the experiment. One commit per step, and the maintainer looks at the app after steps 2 and 3:

1. [x] Engine: `image.js` finds the colors and where they are; `background.js` finds a plain background and makes it transparent. With tests, and the same colors as the experiment on the real images.
2. [x] Ways in: button, drop and paste. Thumbnail with numbered dots; choosing a color and clicking the image replaces it. **Find its colors again** undoes those changes. A click near a contour takes the clean color beside it. Checked with `tools/offscreen.sh` on X11.
3. [x] The image inside the previews, framed or with the checkbox **Remove the background in the examples**, and a button to take it out. The previews grow only while there is an image. The thumbnail always keeps the background, to pick colors from it. Palettes opened from the library show no image, because they do not keep it. Checked with `tools/offscreen.sh` on X11.
4. [x] The maintainer looked at the app on 2026-12-21 and closed the version, and later tried pasting an image copied from a browser and moving the adjustment sliders with an image, with no problem reported.

The image is never saved.

## Done: PowerPoint export (0.7.0)

Chosen format: a `.pptx` file whose theme holds the palette. It opens with a double click in PowerPoint, LibreOffice and Google Slides, and PowerPoint can apply its colors to another presentation (Design › Themes › Browse for Themes). A colors-only `.xml` must be copied into a hidden Office folder, and a `.thmx` theme cannot be opened directly, so both were left out.

1. [x] Experiment: a minimal `.pptx` written in plain JavaScript. See `experiments/pptx-theme/`.
   **Result in LibreOffice 26.2 (2026-12-20), headless:** it opens, the theme colors match, and the theme is kept with its name and its 12 colors. **Result in PowerPoint version 2611, 64 bits, on Windows 11 (2026-12-20), by hand:** it opens without repairs, the colors match, the color menus and a new chart use them, and Browse for Themes applies them to another presentation. **Result in Google Slides (2026-12-20), by hand:** the same. **Experiment passed**; Keynote and PowerPoint for Mac are untested.
   PowerPoint writes Light 1 on every accent fill, and that text is hard to read on some chart colors (contrast 2.8 on the light ones). Hence the shapes ready to copy below.
2. [x] Export module, with tests: `src/frontend/engine/pptx.js` and `zip.js`. The file has a cover, a guide to the 12 colors and shapes ready to copy, whose text reads on every fill. Its texts are in the language of the interface.
3. [x] Button **Export to PowerPoint** beside **Copy all as CSS**, with a save dialog that suggests the name of the palette. The backend writes the file (`src/backend/files.js`); in a browser, while developing, it is a download. Checked in the real app with `tools/offscreen.sh`.
4. [x] The maintainer tried the exported file (2026-12-20) in LibreOffice and Google Slides on Linux, and with the app on Windows in PowerPoint: everything works.

## Done: corners on Windows (0.6.1)

1. [x] tinyjs put the buttons to minimize, maximize and close over the magnifier, in the top right corner of the screen, so the colors there could not be picked
2. [x] Tried by the maintainer on 2026-12-20, in the Windows 11 virtual machine: everything from 0.6.0 works there too, and the magnifier reaches the last row and column of a scaled screen

## Done: Wayland (0.6.0)

1. [x] The eyedropper works on Wayland through the desktop portal. It asks the desktop whether the permission is there, and then takes a single screenshot. The first time, GNOME needs our window in view to ask, so there are two; in Plasma one is enough.
2. [x] After a no, a button to be asked again. It deletes only that answer, and only when the person presses it: GNOME has no place in its settings to change it.
3. [x] It reaches the last row and column of a scaled screen
4. [x] Tried and approved by the maintainer on 2026-12-20, in GNOME and KDE Plasma, in a virtual machine at 100 and 125 %

Known limits: GNOME flashes the screen at each screenshot; with several monitors, Wayland does not tell where the pointer is, so it uses the one where the app is (the main one until 0.20.0).

## Done: Windows (0.5.1)

1. [x] The eyedropper works on Windows as on Linux X11; see experiment 3
2. [x] Tried and approved by the maintainer on 2026-12-19, in a virtual machine

## Done: palette library (0.5.0)

1. [x] Save a proposal with a suggested name, taken from its main color
2. [x] Adjusting a proposal leaves it intact and creates a palette, saved on its own. Undoing every change takes the palette away again.
3. [x] My palettes: open, rename, duplicate, delete (with undo)
4. [x] Tried and approved by the maintainer on 2026-12-18

Everything is in `library.json`, in the data folder of the app. Each palette keeps its starting colors, proposal and adjustments, to go on editing it, and also the final colors, so that a later engine does not change it. A file that cannot be understood is copied aside before saving over it. The file has a version number, to make room for palette families.

## Done: eyedropper (0.4.0)

First on Linux X11.

1. [x] In the app: a button beside the starting color, and one for each color of the adjustment panel. It freezes the monitor under the pointer. The window behind it takes about 100 MB, so it only opens when the pointer reaches one of those buttons, and closes after a minute without use. Screenshots are deleted as soon as they are read.
   Checked on an invisible display: exact colors, also on a monitor placed away from the corner of the desktop. Moving between two real monitors and scaled desktops are still untested.
2. [x] Tried by the maintainer on a real screen: no flash, but slow to open. From click to magnifier on that screen, a typical opening went from about 600 to about 430 ms, and the first one stays at about 720. Coloryard is gone from the captures 33 ms after hiding, so the fixed wait is now 80 ms instead of 200.
3. [x] Area average of 3x3 or 5x5 pixels, and up to five colors in a row to start from all of them
4. [x] The starting row takes one to five colors: swatches, pasted codes or a Color Hunt link
5. [x] Closed by the maintainer on 2026-12-18

Left for later: contrast between two points of the screen.

The button only shows where the screen can be captured. Wayland came in 0.6.0.

## Done: adjusting a proposal (0.3.0)

1. [x] Choose the main, accent or background color. A chosen color is kept exactly and the rest is rebuilt around it, always readable. A background that is too dark becomes the closest light one, because there is no dark theme yet.
2. [x] General controls, cooler to warmer and duller to more vivid. They move only the colors that the person has not chosen.
3. [x] Undo, redo and back to the original. Each proposal keeps its own adjustments until the starting color changes.
4. [x] Tried and approved by the maintainer on 2026-12-18

## Done: first window (0.2.0)

The first window, in `src/frontend`, without a UI framework. Run it with `tinyjs dev`.

1. [x] Choose a color: typed, with the system picker or at random
2. [x] Compare the six proposals, each on a small layout
3. [x] See one on a website, an application and a slide
4. [x] Copy a color, or all of them as CSS variables
5. [x] English and Spanish; light and dark following the system
6. [x] Tried and approved by the maintainer on 2026-12-18

Checked in the real app on an invisible X11 display. Not yet run on Windows or Wayland. The interface is neutral gray on purpose, because a tint would bias how colors look. The page can only read files inside `src/frontend`, so the engine lives there too.

## Done: palette engine (0.1.0)

In `src/frontend/engine`, approved by the maintainer on 2026-12-18:

1. [x] Color conversion: HEX, RGB, HSL, OKLCH, and fitting colors to the sRGB gamut
2. [x] Contrast and color-blindness simulation
3. [x] Light-to-dark scales and tinted grays. Two modes, to be offered as a user option: `exact` keeps the given color untouched as one of the steps; `even` gives every step the same lightness in any hue, which guarantees readable pairs (600 and darker on white, 700 on 100).
4. [x] Roles: from one to five input colors to a full color system, light theme, with six chart colors. `npm run preview` writes `dist/preview.html` to judge it by eye.
   Known limit: a red primary color looks like the error color.
5. [x] Proposals: six distinct alternatives (faithful, sober, vivid, calm, contrasting, warm or cool background), with three spares that replace any that come out alike. Names and descriptions are in `src/frontend/locales`, in English and Spanish.

## Links

- [tinyjs](https://tinyjs.app/) and its [API map](https://tinyjs.app/docs/api-map)
- tinyjs pending work on [Linux](https://github.com/tarwin/tinyjsapp/blob/main/TODO-linux.md) and [Windows](https://github.com/tarwin/tinyjsapp/blob/main/TODO-windows.md)
- [XDG desktop portal support by desktop](https://wiki.archlinux.org/title/XDG_Desktop_Portal)
