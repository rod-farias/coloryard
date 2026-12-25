# Office theme experiment

Disposable code. It answers one question: can **From a file** read the theme colors of
PowerPoint, Word and Excel files, with nothing but the web engine of the app, on Linux
(WebKitGTK) and on Windows (WebView2)? Office files are ZIP files, so it depends on
`DecompressionStream`.

## Run it

From this folder, on either system:

    tinyjs dev

The window reads nine samples by itself. Each line must start with **OK**, also the last
two: a broken file and an old `.ppt`, which must be refused with a message. The same
lines appear in the terminal.

Then **Try your own files**, with files saved by Microsoft Office. Compare the 12 colors
with those of the program: Design › Variants › Colors › Customize Colors in PowerPoint,
Design › Colors in Word and Page Layout › Colors in Excel. The order is dark 1, light 1,
dark 2, light 2, accents 1 to 6, hyperlink and followed hyperlink. The names and colors
of your own files are only shown in the window, not in the terminal.

`node make.js` writes the samples again; it needs LibreOffice and `unzip`.

## How it works

- `unzip.js` reads only the index of the file and the parts it needs, never the pictures.
- `theme.js` follows the relationships from the main document to its theme, instead of
  guessing the path. It also reads which slots a presentation uses for background and
  text, as a dark theme swaps them.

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

## What we learned

- A document has a theme even if nobody chose one: Word and Excel samples of LibreOffice
  carry its standard colors, which say nothing about the document. The app would have to
  recognize the standard themes and say so.
- The theme is not enough: colors given directly to text, backgrounds or shapes, outside
  the theme, are not in it, and this experiment does not read them. Seen by the
  maintainer.
- Files protected with a password and the old formats (`.ppt`, `.doc`, `.xls`) begin
  alike and are not ZIP files. They cannot be read, but they can be told apart from a
  broken file.
