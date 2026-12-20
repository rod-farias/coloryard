# PowerPoint theme experiment

Disposable code. It answers one question: can Coloryard export a palette as a
`.pptx` file whose theme colors work in the programs people use for slides?

## Make the files

    node make.js

It writes `out/coloryard-blue.pptx` and `out/coloryard-yellow.pptx`, from the
faithful proposal of a blue and of a yellow. Each one has three slides:

1. **Cover:** title, band and squares, all in theme colors.
2. **Theme check:** each of the 12 theme colors twice, through the theme (left
   square) and as a fixed color (right square). If the program reads the theme,
   both squares match.
3. **New shapes:** six shapes styled as PowerPoint inserts them: accent fill and
   Light 1 text.

`zip.js` writes the file without dependencies or Node APIs, so it could move to the
app as it is. `pptx.js` builds the parts; `make.js` maps a Coloryard system onto
the 12 slots:

| Office slot | Coloryard |
|---|---|
| Dark 1 | text |
| Light 1 | background |
| Dark 2 | primary, step 800 |
| Light 2 | surface |
| Accent 1–6 | the six chart colors |
| Hyperlink | link |
| Followed hyperlink | on accent soft |

## What to check, by hand

In each program, with each file:

- It opens without a repair message.
- On slide 2 every pair of squares matches.
- The color menu (font or fill color) shows the theme colors of the file.
- A new chart uses Accent 1 to 6, in order.
- PowerPoint only: Design › Themes › Browse for Themes, choosing the file, applies
  its colors to another presentation. Design › Variants › Colors shows the theme.

## Automated check

LibreOffice can convert the files without a window, with a profile of its own:

    soffice -env:UserInstallation=file:///tmp/lo-profile --headless --convert-to pdf out/*.pptx

## Results

**LibreOffice 26.2 (2026-12-20), headless on Linux:** both files open and convert.
On slide 2 every pair of squares matches. Converted to `.odp`, the file keeps the
theme with its name and its 12 colors, not only the colors already used.

**PowerPoint version 2611, 64 bits, on Windows 11 (2026-12-20), by hand in the
virtual machine:** both files
open without a repair message, and on slide 2 every pair of squares matches. The
color menus show the theme colors, and a new chart uses them in order. Browse for
Themes applies the colors to another presentation. Design › Variants › Colors shows
the theme colors in its button and in Customize Colors, but not in the list: that
list holds only Office's own colors and those saved in its Theme Colors folder,
which is expected.

**Google Slides (2026-12-20), by hand in the browser:** the file opens, every pair
of squares matches, the color menus and a new chart use the theme colors, and the
theme colors of the file appear in its theme. **Experiment passed** in LibreOffice,
PowerPoint and Google Slides; Keynote and PowerPoint for Mac are untested.
