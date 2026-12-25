# Coloryard

[Español](README.es.md)

A lightweight desktop app for Linux and Windows that turns a starting color, an
image or a ready-made palette into a complete, usable color system for websites,
applications and presentations.

> **Early stage:** there is nothing to download yet. In version 0.21.0 you start from
> one to five colors, typed, picked from the screen, found in an image such as your
> logo, or read from a PowerPoint, Word or Excel file, a palette of another program
> or a website's style sheet, compare six complete color systems, with readable text
> and chart colors that color-blind people can tell apart, adjust the one you like,
> see it in light and in dark, save it, and export it: to PowerPoint as theme colors,
> to the color menus of LibreOffice, as a palette for GIMP, Inkscape, Krita, Adobe
> programs or Affinity, or as CSS, a Tailwind theme or design tokens, or as a sheet
> of the colors in SVG. A color tool converts codes between programs, finds named
> colors and combinations, checks contrast, and makes gradients, also for PowerPoint. See the
> [plan](PLAN.md).

## Try the engine

With Node.js 22 or newer, and nothing to install:

    npm test
    npm run preview -- "#1f4e9e"

The second command writes `dist/preview.html`; open it in a browser.

## Try the window

With [tinyjs](https://tinyjs.app/) 0.83.1 or newer:

    tinyjs dev

See [DEVELOPMENT.md](DEVELOPMENT.md) to set up a computer.

## License

Copyright (C) 2026 Rodrigo Farías

Coloryard is free software: you can redistribute it and/or modify it under the
terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

The conversion of CMYK colors comes from [pdf.js](https://github.com/mozilla/pdf.js),
by the Mozilla Foundation, under the [Apache License 2.0](LICENSES/Apache-2.0.txt).
