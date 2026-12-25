// SPDX-License-Identifier: GPL-3.0-or-later
//
// Saved palettes: how they are in memory, and how they are written in the file.
//
// In memory, a palette is { id, name, created, modified, start, base, adjustments, result }:
//   start        the colors that the person began with
//   base         the proposal it comes from, an entry of buildProposals
//   adjustments  see engine/adjust.js
//   result       { roles, charts } with the final colors; also { dark }, its dark version,
//                when it comes from the file. Get it with darkOf
// The result can be computed from the rest, but it is kept too: a later version of the
// engine might give other colors, and a saved palette must not change on its own.
import { adjustSystem, UNADJUSTED } from './engine/adjust.js';
import { formatHex, parseHex } from './engine/color.js';
import { buildDark } from './engine/dark.js';
import { buildSystem } from './engine/system.js';

const VERSION = 1;
const isColor = (value) => typeof value === 'object' && value !== null && 'r' in value;

// Copies a value, changing colors into HEX codes and back.
function mapValues(value, change) {
  const changed = change(value);
  if (changed !== value || typeof value !== 'object' || value === null) return changed;
  if (Array.isArray(value)) return value.map((inner) => mapValues(inner, change));
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, mapValues(inner, change)]));
}
const pack = (value) => mapValues(value, (inner) => (isColor(inner) ? formatHex(inner) : inner));
const unpack = (value) => mapValues(value, (inner) => {
  if (typeof inner !== 'string' || !inner.startsWith('#')) return inner;
  const rgb = parseHex(inner);
  if (!rgb) throw new Error('not a color: ' + inner);
  return rgb;
});

export function computeResult(base, adjustments) {
  const { roles, charts } = adjustSystem(base, adjustments);
  return { roles, charts };
}

// The dark version of a result, as { roles, charts }, worked out only once for each one.
const darkVersions = new WeakMap();
export function darkOf(result) {
  if (result.dark) return result.dark;
  if (!darkVersions.has(result)) darkVersions.set(result, buildDark(result));
  return darkVersions.get(result);
}

let lastId = 0;
export function createPalette({ name, start, base, adjustments, result = computeResult(base, adjustments) }, now = Date.now()) {
  lastId = Math.max(now, lastId + 1); // two in the same millisecond still differ
  return { id: lastId.toString(36), name, created: now, modified: now, start, base, adjustments, result };
}

export function formatLibrary(palettes) {
  return JSON.stringify({
    version: VERSION,
    palettes: palettes.map(({ id, name, created, modified, start, base, adjustments, result }) => ({
      id, name, created: new Date(created).toISOString(), modified: new Date(modified).toISOString(),
      ...pack({ start, base: { id: base.id, palette: base.palette, options: base.options }, adjustments, result: { roles: result.roles, charts: result.charts, dark: darkOf(result) } }),
    })),
  }, null, 1) + '\n';
}

const isComplete = ({ roles, charts }, system) => Object.keys(system.roles).every((role) => isColor(roles[role]))
  && charts.length === system.charts.length && charts.every(isColor);

// Palettes saved before 0.18.0 have no dark version, and a damaged one is no loss: null,
// and it is worked out again.
function readDark(dark, system) {
  try {
    const read = unpack(dark);
    return isComplete(read, system) ? read : null;
  } catch {
    return null;
  }
}

function readPalette(record) {
  const { id, name } = record;
  if (typeof id !== 'string' || typeof name !== 'string') throw new Error('no id or name');
  const [created, modified] = [record.created, record.modified].map(Date.parse);
  if (Number.isNaN(created + modified)) throw new Error('no dates');
  const { dark, ...light } = record.result;
  const { start, base, adjustments, result } = unpack({ start: record.start, base: record.base, adjustments: record.adjustments, result: light });
  const system = buildSystem(base.palette, base.options);
  if (!isComplete(result, system) || !start.every(isColor)) throw new Error('colors missing');
  return { id, name, created, modified, start, base: { ...base, system }, adjustments: { ...UNADJUSTED, ...adjustments }, result: { ...result, dark: readDark(dark, system) } };
}

// Returns { palettes, complete }. It is not complete when the file, or something in it,
// cannot be understood: then the original must be set aside before saving over it.
export function parseLibrary(text) {
  if (text === null) return { palettes: [], complete: true };
  try {
    const { version, palettes: records } = JSON.parse(text);
    const palettes = [];
    for (const record of records) {
      try { palettes.push(readPalette(record)); } catch (error) { console.error('Unreadable palette:', error); }
    }
    return { palettes, complete: version === VERSION && palettes.length === records.length };
  } catch (error) {
    console.error('Unreadable library:', error);
    return { palettes: [], complete: false };
  }
}
