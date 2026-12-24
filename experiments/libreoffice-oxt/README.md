# LibreOffice palette and theme experiment

Disposable code. It answers one question: how can Coloryard put a palette into
LibreOffice, both in its color menus and as a document theme, in a way that people
who are not designers can follow?

## Make the files

    node make.js

It writes `out/azul.oxt` and `out/amarillo.oxt`, two extensions from the faithful
proposal of a blue and of a yellow with purple, with Spanish names. Each one has:

- `palette/<name>.soc`: the 17 colors of the palette view, in LibreOffice's own
  palette format, which is XML in UTF-8.
- `themes/<name>.theme`: the 12 theme colors, the same as in the `.pptx` export, in
  the format of `share/themes` in the LibreOffice installation.
- `Paths.xcu`: adds both folders of the extension to the `Palette` and `DocumentTheme`
  paths of LibreOffice.

## Results in LibreOffice 26.2.2 on Linux X11 (2026-12-24)

Tried with a temporary profile on an invisible display, with `unopkg add`, which is
what the Extension Manager does when an `.oxt` file is opened.

- **Palette from the extension: works.** Both palettes appear in every color menu
  (Draw, Impress), named after the file, with their 17 colors and their names with
  accents (“Éxito”). Two extensions with different identifiers live side by side.
- **Theme from the extension: does not work.** The extension adds its folder to the
  `DocumentTheme` path, but Format › Theme (in the master view of Impress) only lists
  the themes of LibreOffice.
- **Theme in the profile: works.** A `.theme` file copied into `user/themes` of the
  profile appears in Format › Theme, with its name and colors. Applied, its 12 colors
  and their lighter and darker variants become the “Theme colors” palette of the
  color menus.
- Found on the way, in `../../`: LibreOffice reads `.gpl` files as Latin-1, so accents
  break; `.ase` files are read well, but the end of a group becomes one more black
  color.

Not tried: opening the `.oxt` with a double click, Writer and Calc, Windows, and the
Flatpak and Snap packages of LibreOffice, whose profiles are in other folders.
