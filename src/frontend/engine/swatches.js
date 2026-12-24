// SPDX-License-Identifier: GPL-3.0-or-later
//
// Exports a color system as a palette of named swatches for design programs: GIMP,
// Inkscape, Krita and LibreOffice read .gpl; Adobe programs, Affinity and LibreOffice
// read .ase. Only the colors that the palette view shows go in, so that the menus of
// those programs stay short.

// [name, rgb] pairs: the roles that `names.roles` names, in its order, then the charts.
// `names.chart` is a text with {n}, such as 'Chart {n}'.
export function namedColors({ roles, charts }, names) {
  return [
    ...Object.entries(names.roles).map(([role, name]) => [name, roles[role]]),
    ...charts.map((rgb, i) => [names.chart.replace('{n}', i + 1), rgb]),
  ];
}

const bytes = (rgb) => [rgb.r, rgb.g, rgb.b].map((value) => Math.round(value * 255));

// A GIMP palette, as text. Names may not span lines.
export function exportGpl(colors, name) {
  const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
  const lines = colors.map(([swatch, rgb]) => `${bytes(rgb).map((value) => String(value).padStart(3)).join(' ')}\t${oneLine(swatch)}`);
  return `GIMP Palette\nName: ${oneLine(name)}\nColumns: 6\n#\n${lines.join('\n')}\n`;
}

// Adobe Swatch Exchange: binary, big-endian, version 1.0. Names are UTF-16 with a final
// zero. No group: LibreOffice 26.2 takes the end of a group for one more color, black.
const COLOR = 0x0001, NORMAL = 2;

export function exportAse(colors) {
  const blocks = [];
  const text = (value) => {
    const units = [...value].flatMap((char) => {
      const code = char.codePointAt(0);
      return code > 0xffff ? [0xd800 + ((code - 0x10000) >> 10), 0xdc00 + ((code - 0x10000) & 0x3ff)] : [code];
    });
    return [units.length + 1, ...units, 0];
  };
  for (const [swatch, rgb] of colors) {
    blocks.push({ type: COLOR, parts: [['u16s', text(swatch)], ['ascii', 'RGB '], ['f32s', [rgb.r, rgb.g, rgb.b]], ['u16s', [NORMAL]]] });
  }

  const size = (part) => ({ u16s: 2, f32s: 4, ascii: 1 }[part[0]] * part[1].length);
  const length = blocks.reduce((sum, block) => sum + 6 + block.parts.reduce((total, part) => total + size(part), 0), 12);
  const view = new DataView(new ArrayBuffer(length));
  let at = 0;
  const write = {
    u16s: (values) => { for (const value of values) { view.setUint16(at, value); at += 2; } },
    u32: (value) => { view.setUint32(at, value); at += 4; },
    f32s: (values) => { for (const value of values) { view.setFloat32(at, value); at += 4; } },
    ascii: (value) => { for (const char of value) view.setUint8(at++, char.charCodeAt(0)); },
  };
  write.ascii('ASEF');
  write.u16s([1, 0]);
  write.u32(blocks.length);
  for (const { type, parts } of blocks) {
    write.u16s([type]);
    write.u32(parts.reduce((total, part) => total + size(part), 0));
    for (const [kind, value] of parts) write[kind](value);
  }
  return new Uint8Array(view.buffer);
}
