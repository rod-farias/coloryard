# Office theme experiment

Disposable code. It answers two questions. The first: can **From a file** read the theme colors of
PowerPoint, Word and Excel files, with nothing but the web engine of the app, on Linux
(WebKitGTK) and on Windows (WebView2)? Office files are ZIP files, so it depends on
`DecompressionStream`. The second, after the maintainer saw that the theme leaves out the
colors given by hand: does a list of the colors **really used**, the most important first,
look like the document?

## Run it

From this folder, on either system:

    tinyjs dev

The window reads twelve samples by itself. No line may start with **WRONG** or **FAILED**,
and `used.pptx`, `used.docx` and `used.xlsx` have two **OK** lines. The last two samples
are OK too: a broken file and an old `.ppt`, which must be refused with a message. The same
lines appear in the terminal.

Then **Try your own files**, with files saved by Microsoft Office. Compare the 12 colors
with those of the program: Design › Variants › Colors › Customize Colors in PowerPoint,
Design › Colors in Word and Page Layout › Colors in Excel. The order is dark 1, light 1,
dark 2, light 2, accents 1 to 6, hyperlink and followed hyperlink. The names and colors
of your own files are only shown in the window, not in the terminal.

Below the theme come the colors used, up to 24, each with the number of uses, where (fill,
text, line, table, chart...) and whether it comes from a slot of the theme or is `direct`.
Compare them with what you see in the document.

`node check.js` checks in Node the used colors of the three samples and some shades seen in
Office, and `node check.js file...` lists the used colors of any file.

`node make.js` writes the samples again; it needs LibreOffice and `unzip`.

## How it works

- `unzip.js` reads only the index of the file and the parts it needs, never the pictures.
- `theme.js` follows the relationships from the main document to its theme, instead of
  guessing the path. It also reads which slots a presentation uses for background and
  text, as a dark theme swaps them.
- `used.js` counts uses: 3 for a fill, 2 for each paragraph of text and 1 for a line. It
  follows styles, layouts, slide masters and table styles, as most colors are not written
  where they are seen. A theme color made lighter or darker counts as it is seen, with
  the formula of each program (`shades.js`), and says so: `accent2 lighter`. In Excel, a color
  counts by the root of its number of cells. The table styles of Excel are not in the
  file: the color of their headings was measured in its 60 styles. It reads up to 8 MB of
  each part and 40 MB in all, and says when it left something out.
- Not read: pictures, translucent colors (under 50 %), conditional formats, WordArt and
  shapes in the old VML format, and the newest kinds of charts (such as waterfall). Of the
  table styles of Excel, neither the bands of the rows nor the text under the headings; of
  those of Word, neither the fill of the first column nor the borders. Of a chart, only the
  series: not its titles, axes and grid, usually gray.

## Results

**Linux, WebKitGTK 2.52 (2026-12-24), in the invisible display of `tools/offscreen.sh`:**
the nine samples are right, in 8 to 13 ms each: `.pptx`, `.potx`, `.docx` and `.xlsx`
written by LibreOffice, a `.pptx` of Coloryard, and a `.thmx` and a dark `.pptx` made by
hand. In Node, a presentation of 300 MB takes 6 ms, and a part that unpacks to more than
8 MB is refused.

**Windows, WebView2 (2026-12-25), by the maintainer:** the nine samples are right.

**The maintainer's own files, on Windows (2026-12-25):** the name shown is that of the
theme of the document, and its theme colors are read. Which programs and formats were
tried was not noted.

**Used colors, on Linux (2026-12-25):** the three samples with colors known beforehand are
right, in Node and in the window, in under 30 ms. A presentation of Coloryard gives the
same list before and after LibreOffice writes it again. In six templates of LibreOffice
saved as `.pptx`, the list agrees with what is seen, except as noted below. A sheet of
800,000 cells takes 0.2 s in Node, but only its first 8 MB are read.

**Used colors, on a presentation from the web (2026-12-25), by the maintainer:** every color
of the list is in the document, except one that could not be found: the outline, of no
width, of a filled shape. Such outlines are no longer counted.

**Used colors, with Microsoft Office on Windows (2026-12-25):** three files of the
maintainer, one of each program, and three made with Office itself for this, with SmartArt,
charts, tables, gradients, patterns, groups and shapes. The window and Node give the same
lists, in about 0.2 s at most.

- Checked against the pixels that PowerPoint paints, the cells that Excel shows and the PDF
  of Word. For the Word file of the maintainer, only against the text of the file.
- Three mistakes were found and corrected. A colorful SmartArt gave greens that are not
  there, as `hueOff` and `satOff` were not applied; now its colors are exact. Patterns and
  borders of Excel cells were missing. The headings of tables in Word and Excel, white by
  the style of the table, counted as black.
- After the corrections, the only colors found missing are those under “Not read” and an
  outline of no width, which PowerPoint does draw, as a hair.
- Not tried: WordArt, other layouts of SmartArt, and other kinds of charts than columns,
  pie, line and waterfall.

**The same, repeated on Linux (2026-12-25), WebKitGTK 2.52, in an invisible display:** the
samples are right, and the window gives for the six files in `samples/` exactly the lists
of Node, in at most 0.16 s each. `make.js` writes the three `used` samples byte by byte as
they were written on Windows, and with the samples it writes the window is right too. The
files were opened by the page itself, not with the button.

**Shades of the theme, on Linux (2026-12-25):** in a workbook of the maintainer saved by
Excel, `#DA9694` was missing: the file says "accent 2, 40 % lighter", and the list showed
the base color, as first decided. Now it shows the shade. The formula for Excel gives
that color exactly, and 27 of 30 shades of the Office 2007 theme as remembered, not
measured; the other three are off by two units at most. For Word, the color saved
beside the shade is used.

## What we learned

- Counting pieces is not measuring area: in one template, a dark strip in several pieces
  goes before the green that fills most of the slide. Slides give the size of each shape,
  so the area could count.
- A template whose background is a picture gives no colors.
- A document has a theme even if nobody chose one: Word and Excel samples of LibreOffice
  carry its standard colors, which say nothing about the document. The app would have to
  recognize the standard themes and say so.
- The theme is not enough: colors given directly to text, backgrounds or shapes, outside
  the theme, are not in it. Seen by the maintainer; hence the list of used colors.
- Black and white usually go first: in a long Word document, black weighs 1198 and the next
  color 15. The app could take them apart, as text and background, and make the palette
  with the others.
- Files protected with a password and the old formats (`.ppt`, `.doc`, `.xls`) begin
  alike and are not ZIP files. They cannot be read, but they can be told apart from a
  broken file.
