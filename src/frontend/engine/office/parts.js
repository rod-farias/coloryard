// SPDX-License-Identifier: GPL-3.0-or-later
//
// The parts of an Office file, which point at each other, and the 12 colors of a theme.
import { THEME_SLOTS } from '../pptx.js';
import { attributes } from './xml.js';

const folder = (path) => path.slice(0, path.lastIndexOf('/') + 1);
const resolve = (from, target) => decodeURIComponent(new URL(target, 'http://x/' + folder(from)).pathname.slice(1));

// The parts that `path` points at with a relationship of that kind: officeDocument, theme...
export async function allRelated(zip, path, kind) {
  const xml = await zip.text(`${folder(path)}_rels/${path.slice(folder(path).length)}.rels`);
  return [...(xml ?? '').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map(([tag]) => attributes(tag))
    .filter(({ Type, Target, TargetMode }) => Type?.endsWith('/' + kind) && Target && TargetMode !== 'External')
    .map(({ Target }) => resolve(path, Target));
}
export const related = async (zip, path, kind) => (await allRelated(zip, path, kind))[0] ?? null;

// '#rrggbb' or null
function colorOf(xml) {
  const [, kind, tag] = xml.match(/<(?:\w+:)?(srgbClr|sysClr)\s([^>]*)>/) ?? [];
  const { val, lastClr } = attributes(tag ?? '');
  const hex = kind === 'sysClr' ? lastClr ?? { windowText: '000000', window: 'FFFFFF' }[val] : val;
  return /^[0-9a-f]{6}$/i.test(hex ?? '') ? '#' + hex.toLowerCase() : null;
}

// { slot: '#rrggbb' or null } of the text of a theme part, or null
export function schemeOf(xml) {
  const [scheme, , inner] = xml?.match(/<((?:\w+:)?clrScheme)\b[^>]*>([\s\S]*?)<\/\1>/) ?? [];
  if (!scheme) return null;
  return Object.fromEntries(THEME_SLOTS.map((slot) => [slot, colorOf(inner.match(new RegExp(`<((?:\\w+:)?${slot})\\b[^>]*>([\\s\\S]*?)</\\1>`))?.[2] ?? '')]));
}
