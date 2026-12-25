// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the colors of a PowerPoint, Word or Excel file and chooses the few that make its
// palette. What counts is what is seen, given directly or through the theme. A file that
// uses no color of its own gives those of its theme.
import { formatHex, parseHex, rgbToOklch } from '../color.js';
import { VIVID, choose, merge } from '../found.js';
import { Count } from './count.js';
import { workbook } from './excel.js';
import { allRelated, related, schemeOf } from './parts.js';
import { presentation } from './powerpoint.js';
import { MAX_PART, openZip } from './unzip.js';
import { wordDocument } from './word.js';
import { parse } from './xml.js';

const MAX_TOTAL = 40e6; // characters read of a file; the rest is left out
// Files with a password and those of old versions begin alike, and are not ZIP files.
const NOT_ZIP = 'd0cf11e0';
const OLD = /\.(ppt|pps|pot|doc|dot|xls|xlt)$/i;

// The first two accents of the themes that a new document has, which nobody chose:
// Office 2007, 2013, 2016 and 2023, and LibreOffice.
const STANDARD = ['#4f81bd #c0504d', '#5b9bd5 #ed7d31', '#4472c4 #ed7d31', '#156082 #e97132', '#18a303 #0369a3'];

// What each color of the theme weighs when the document uses none: the accents in their
// order, then the plain background and text, then the others.
const THEME_WEIGHTS = { accent1: 12, accent2: 11, accent3: 10, accent4: 9, accent5: 8, accent6: 7, lt1: 4, dk1: 4, dk2: 3, lt2: 3, hlink: 1, folHlink: 1 };

// Thrown for a file that cannot be read for a reason that the person can solve.
export class OfficeError extends Error {
  constructor(reason) { super(reason); this.reason = reason; } // 'old' or 'protected'
}

const isVivid = ({ rgb }) => rgbToOklch(rgb).c >= VIVID;

// from: slots and shades, such as ['accent2 lighter', 'direct'].
const toFound = ({ hex, weight, uses, from }) => {
  const origins = from.filter((name) => name !== 'direct');
  return { rgb: parseHex(hex), weight, uses, names: origins, slot: origins[0]?.split(' ')[0] ?? null };
};

// file: a File, or a Blob with a name. Resolves to:
//   found    every distinct color, the most important first: { rgb, weight, uses, names,
//            slot }, where names are the theme colors it comes from: 'accent2 lighter'
//   chosen   the colors for a palette, two to five when the file has them
//   notice   'theme' when the colors are those of the theme, as the document uses none;
//            'standard' when, besides, it is the theme that every new document has;
//            'cut' when the file was too large to read it all; or null
export async function readOffice(file) {
  const start = [...new Uint8Array(await file.slice(0, 4).arrayBuffer())].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (start === NOT_ZIP) throw new OfficeError(OLD.test(file.name ?? '') ? 'old' : 'protected');
  const zip = await openZip(file), main = await related(zip, '', 'officeDocument');
  if (!main) throw new Error('not an Office file');
  const count = new Count(), trees = new Map(), themes = new Map();
  let total = 0, cut = false;

  const read = async (path) => {
    if (!path) return null;
    // Layouts and masters are read once, however many slides use them.
    if (!trees.has(path)) trees.set(path, parse(await read.text(path)));
    return trees.get(path);
  };
  read.zip = zip;
  read.text = async (path) => {
    if (total > MAX_TOTAL) { cut = true; return ''; }
    const text = await zip.text(path, true) ?? '';
    if (text.length >= MAX_PART) cut = true;
    total += text.length;
    return text;
  };
  // The colors of the theme of a part: { slot: '#rrggbb' or null }, or null.
  read.theme = async (part) => {
    if (!themes.has(part)) {
      const path = await related(zip, part, 'theme');
      themes.set(part, path && schemeOf(await zip.text(path)));
    }
    return themes.get(part);
  };

  // By what it holds and not by the end of its name.
  const has = async (kind) => (await allRelated(zip, main, kind)).length > 0;
  if (await has('slideMaster') || await has('slide')) await presentation(read, main, count);
  else if (await has('worksheet')) await workbook(read, main, count);
  else if (main.startsWith('word/')) await wordDocument(read, main, count);

  const found = merge([...count.colors.values()].map(toFound));
  if (found.some(isVivid)) return { found, chosen: choose(found), notice: cut ? 'cut' : null };

  const theme = await read.theme(main) ?? {};
  const own = merge(Object.entries(THEME_WEIGHTS).filter(([slot]) => theme[slot])
    .map(([slot, weight]) => toFound({ hex: theme[slot], weight, uses: 0, from: [slot] })));
  if (!own.some(isVivid)) return { found, chosen: choose(found), notice: cut ? 'cut' : null };
  const isStandard = STANDARD.includes(`${theme.accent1} ${theme.accent2}`);
  return { found: own, chosen: choose(own), notice: isStandard ? 'standard' : 'theme' };
}
