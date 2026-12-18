# Coloryard

[Español](README.es.md)

A lightweight desktop app for Linux and Windows that turns a starting color, an
image or a ready-made palette into a complete, usable color system for websites,
applications and presentations.

> **Early stage:** there is no usable app yet. Version 0.1.0 is the palette engine:
> it turns one to five colors into six complete color systems, with readable text
> and chart colors that color-blind people can tell apart. See the [plan](PLAN.md).

## Try the engine

With Node.js 22 or newer, and nothing to install:

    npm test
    npm run preview -- "#1f4e9e"

The second command writes `dist/preview.html`; open it in a browser.

## License

Copyright (C) 2026 Rodrigo Farías

Coloryard is free software: you can redistribute it and/or modify it under the
terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).
