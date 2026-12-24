// SPDX-License-Identifier: GPL-3.0-or-later
//
// Disposable code: writes LibreOffice extensions with the palette of a Coloryard color
// system, for its color menus, and its document theme, for Format › Themes. See README.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseHex, formatHex } from '../../src/frontend/engine/color.js';
import { THEME_SLOTS, themeColors } from '../../src/frontend/engine/pptx.js';
import { namedColors } from '../../src/frontend/engine/swatches.js';
import { buildSystem } from '../../src/frontend/engine/system.js';
import { zip } from '../../src/frontend/engine/zip.js';
import es from '../../src/frontend/locales/es.js';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// LibreOffice's own palette format, XML in UTF-8, as in share/palette.
const soc = (colors) => `<?xml version="1.0" encoding="UTF-8"?>
<office:color-table xmlns:office="http://openoffice.org/2000/office" xmlns:draw="http://openoffice.org/2000/drawing">
${colors.map(([name, rgb]) => `<draw:color draw:name="${escape(name)}" draw:color="${formatHex(rgb)}"/>`).join('\n')}
</office:color-table>
`;

// A document theme, as in share/themes.
const THEME_NAMES = { dk1: 'dark1', lt1: 'light1', dk2: 'dark2', lt2: 'light2', hlink: 'hyperlink', folHlink: 'followed-hyperlink' };
const theme = (system, name) => `<?xml version="1.0" encoding="UTF-8"?>
<theme name="${escape(name)}">
    <theme-colors name="${escape(name)}">
${THEME_SLOTS.map((slot) => `        <color name="${THEME_NAMES[slot] ?? slot}" color="${formatHex(themeColors(system)[slot]).toUpperCase()}" />`).join('\n')}
    </theme-colors>
</theme>
`;

// Adds the folders of the extension to the paths where LibreOffice looks for palettes
// and for document themes.
const paths = `<?xml version="1.0" encoding="UTF-8"?>
<oor:component-data xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" oor:name="Paths" oor:package="org.openoffice.Office">
  <node oor:name="Paths">
    <node oor:name="Palette" oor:op="fuse">
      <node oor:name="InternalPaths">
        <node oor:name="%origin%/palette" oor:op="fuse"/>
      </node>
    </node>
    <node oor:name="DocumentTheme" oor:op="fuse">
      <node oor:name="InternalPaths">
        <node oor:name="%origin%/themes" oor:op="fuse"/>
      </node>
    </node>
  </node>
</oor:component-data>
`;

const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="http://openoffice.org/2001/manifest">
  <manifest:file-entry manifest:full-path="Paths.xcu" manifest:media-type="application/vnd.sun.star.configuration-data"/>
</manifest:manifest>
`;

const description = (id, name) => `<?xml version="1.0" encoding="UTF-8"?>
<description xmlns="http://openoffice.org/extensions/description/2006" xmlns:xlink="http://www.w3.org/1999/xlink">
  <identifier value="${id}"/>
  <version value="1.0"/>
  <display-name><name lang="es">${escape(name)}</name></display-name>
  <publisher><name xlink:href="https://github.com/rod-farias/coloryard" lang="es">Coloryard</name></publisher>
</description>
`;

function extension(hexes, name, id) {
  const system = buildSystem(hexes.map(parseHex));
  const colors = namedColors(system, { roles: es.roles, chart: es.exports.chart });
  return zip([
    ['META-INF/manifest.xml', manifest],
    ['description.xml', description(id, name)],
    ['Paths.xcu', paths],
    [`palette/${name}.soc`, soc(colors)],
    [`themes/${name}.theme`, theme(system, name)],
  ]);
}

mkdirSync(new URL('out', import.meta.url), { recursive: true });
writeFileSync(new URL('out/azul.oxt', import.meta.url), extension(['#1f4e9e'], 'Azul · Fiel', 'org.coloryard.palette.azul-fiel'));
writeFileSync(new URL('out/amarillo.oxt', import.meta.url), extension(['#f5b700', '#5b2a6e'], 'Amarillo · Fiel', 'org.coloryard.palette.amarillo-fiel'));
console.log('out/azul.oxt, out/amarillo.oxt');
