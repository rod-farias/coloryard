<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-on-dark.svg">
    <img src="brand/logo-on-light.svg" alt="Coloryard" height="56">
  </picture>
</h1>

[Español](README.es.md)

Coloryard is a lightweight desktop app for Linux and Windows. Give it a color, your
logo or a file, and it gives you a complete set of colors that go together: for a
presentation, a website or an application. You do not need to know about color.

![Six proposals made from a blue and a yellow, each one shown on a small website](docs/screenshots/en/proposals.png)

> **Early stage:** there is nothing to download yet. Version 0.21.0 works, and you can
> [run it from the source code](#try-it).

## What it does

### Shows the colors in use

Many tools give you five nice colors and leave the rest to you. Coloryard also decides
which one is the background, which one goes on the buttons and which gray to use, and
shows them on a website, an application and a slide. The text is readable, and the colors
for charts are chosen so that color-blind people can tell them apart.

Choose one of the six proposals, change its main color, its accent or its background, make
the rest warmer or more vivid, and save the result.

![A palette on a website, an application and a slide, with the list of its colors](docs/screenshots/en/palette.png)

Every palette has a dark version too.

![The dark version of the same palette](docs/screenshots/en/dark.png)

### Starts from what you have

- **One to five colors**, typed or picked from anywhere on the screen.
- **An image**, such as your logo.
- **A file:** PowerPoint, Word or Excel, a palette of another program (GPL, ASE, SOC or
  JSON), or a style sheet of a website (CSS, SCSS or LESS).

![The colors found in a logo, and proposals made with them](docs/screenshots/en/image.png)

### Takes the colors to your programs

- **Presentations and documents:** a PowerPoint theme, which also works in LibreOffice and
  Google Slides, and the color menus of LibreOffice.
- **Design:** GIMP, Inkscape, Krita, Adobe programs and Affinity, or a sheet of the colors
  in SVG.
- **Websites and applications:** CSS variables, a Tailwind CSS theme or design tokens.

![The list of formats to export a palette](docs/screenshots/en/export.png)

### Helps with single colors too

Convert codes between programs (HEX, RGB, HSL, OKLCH, C#, XAML, Win32 and CMYK), find
colors that combine, check whether a text is readable, make gradients, also for
PowerPoint, and search colors by name.

![A color with its combinations, and its lighter and darker tones](docs/screenshots/en/combinations.png)

The interface is in English and Spanish.

## Try it

There are no installers yet. With [tinyjs](https://tinyjs.app/) 0.83.1 or newer, in the
folder of the source code:

    tinyjs dev

[DEVELOPMENT.md](DEVELOPMENT.md) explains how to set up a computer, and
[PLAN.md](PLAN.md) has the design, what has been tested and what comes next.

## How it was made

Made by Rodrigo Farías with [tinyjs](https://tinyjs.app/) and the help of
[Claude](https://claude.com/), an AI.

## License

Copyright (C) 2026 Rodrigo Farías

Coloryard is free software: you can redistribute it and/or modify it under the
terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

The conversion of CMYK colors comes from [pdf.js](https://github.com/mozilla/pdf.js),
by the Mozilla Foundation, under the [Apache License 2.0](LICENSES/Apache-2.0.txt).
The downloads also carry tinyjs and [other free software](LICENSES/THIRD-PARTY.txt).
