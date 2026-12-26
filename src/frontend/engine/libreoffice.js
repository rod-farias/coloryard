// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports named swatches as a LibreOffice extension (.oxt): opened, LibreOffice offers
// to install it, and the palette appears in the color menus of Writer, Calc, Impress
// and Draw. It can be removed in Tools › Extension Manager. The palette is in
// LibreOffice's own format, XML in UTF-8, because LibreOffice reads .gpl as Latin-1.
// See experiments/libreoffice-oxt in v0.21.0.
import { formatHex } from './color.js';
import { crc32, zip } from './zip.js';

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const soc = (colors) => `<?xml version="1.0" encoding="UTF-8"?>
<office:color-table xmlns:office="http://openoffice.org/2000/office" xmlns:draw="http://openoffice.org/2000/drawing">
${colors.map(([name, rgb]) => `<draw:color draw:name="${escape(name)}" draw:color="${formatHex(rgb)}"/>`).join('\n')}
</office:color-table>
`;

// Adds the palette folder of the extension to those where LibreOffice looks.
const PATHS = `<?xml version="1.0" encoding="UTF-8"?>
<oor:component-data xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" oor:name="Paths" oor:package="org.openoffice.Office">
  <node oor:name="Paths">
    <node oor:name="Palette" oor:op="fuse">
      <node oor:name="InternalPaths">
        <node oor:name="%origin%/palette" oor:op="fuse"/>
      </node>
    </node>
  </node>
</oor:component-data>
`;

const MANIFEST = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="http://openoffice.org/2001/manifest">
  <manifest:file-entry manifest:full-path="Paths.xcu" manifest:media-type="application/vnd.sun.star.configuration-data"/>
</manifest:manifest>
`;

// The identifier comes from the name, so that a palette exported again replaces the
// one installed, and palettes with other names live side by side. The version grows
// with the date, so that LibreOffice takes the new one as an update.
const description = (name, language, date) => `<?xml version="1.0" encoding="UTF-8"?>
<description xmlns="http://openoffice.org/extensions/description/2006">
  <identifier value="org.coloryard.palette.${crc32(new TextEncoder().encode(name)).toString(16).padStart(8, '0')}"/>
  <version value="1.${Math.floor(date.getTime() / 1000)}"/>
  <display-name><name lang="${language}">${escape(name)}</name></display-name>
  <publisher><name lang="${language}">Coloryard</name></publisher>
</description>
`;

// LibreOffice names the palette after its file, which must be a valid name everywhere.
const fileName = (name) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').trim() || 'Coloryard';

// colors: [[name, rgb]], as namedColors gives them.
export function exportOxt(colors, name, { language = 'en', date = new Date() } = {}) {
  return zip([
    ['META-INF/manifest.xml', MANIFEST],
    ['description.xml', description(name, language, date)],
    ['Paths.xcu', PATHS],
    [`palette/${fileName(name)}.soc`, soc(colors)],
  ], date);
}
