// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the theme of an Office file and its 12 colors. Without DOMParser, so that it
// could be tested in Node like the rest of the engine.
import { openZip } from './unzip.js';

export const SLOTS = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];

const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [name, a ?? b]));
const folder = (path) => path.slice(0, path.lastIndexOf('/') + 1);
const resolve = (from, target) => decodeURIComponent(new URL(target, 'http://x/' + folder(from)).pathname.slice(1));

// The part that `path` points at with a relationship of that kind: officeDocument, theme...
async function related(zip, path, kind) {
  const xml = await zip.text(`${folder(path)}_rels/${path.slice(folder(path).length)}.rels`);
  for (const [tag] of (xml ?? '').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)) {
    const { Type, Target } = attributes(tag);
    if (Type?.endsWith('/' + kind) && Target) return resolve(path, Target);
  }
  return null;
}

// '#rrggbb' or null
function colorOf(xml) {
  const [, kind, tag] = xml.match(/<(?:\w+:)?(srgbClr|sysClr)\s([^>]*)>/) ?? [];
  const { val, lastClr } = attributes(tag ?? '');
  const hex = kind === 'sysClr' ? lastClr ?? { windowText: '000000', window: 'FFFFFF' }[val] : val;
  return /^[0-9a-f]{6}$/i.test(hex ?? '') ? '#' + hex.toLowerCase() : null;
}

// Resolves to { path, name, colors: { slot: '#rrggbb' or null }, map }, or to null when
// the file has no theme. `map` tells which slots a presentation uses for background and
// text, which a dark theme swaps.
export async function readTheme(file) {
  const [magic] = new Uint32Array(await file.slice(0, 4).arrayBuffer().then((b) => (b.byteLength === 4 ? b : new ArrayBuffer(4))));
  if (magic === 0xe011cfd0) throw new Error('old Office format, or protected with a password');
  const zip = await openZip(file);
  const main = await related(zip, '', 'officeDocument');
  const path = main && await related(zip, main, 'theme');
  const xml = path && await zip.text(path);
  if (!xml) return null;
  const [scheme, , inner] = xml.match(/<((?:\w+:)?clrScheme)\b[^>]*>([\s\S]*?)<\/\1>/) ?? [];
  if (!scheme) return null;
  const colors = Object.fromEntries(SLOTS.map((slot) => [slot, colorOf(inner.match(new RegExp(`<((?:\\w+:)?${slot})\\b[^>]*>([\\s\\S]*?)</\\1>`))?.[2] ?? '')]));
  const master = await related(zip, main, 'slideMaster'), masterXml = master && await zip.text(master);
  const { bg1, tx1 } = attributes(masterXml?.match(/<(?:\w+:)?clrMap\s[^>]*>/)?.[0] ?? '');
  return { path, name: attributes(scheme.match(/^<[^>]*>/)[0]).name ?? '', colors, map: bg1 ? { bg1, tx1 } : null };
}
