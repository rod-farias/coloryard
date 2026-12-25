// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes dist/preview.html, to judge the engine by eye: the six proposals for each
// sample palette and, below, the palettes as they are, applied to a website, an
// application and a slide, each in its light and its dark version. Other colors can be given instead:
//   npm run preview -- "#1f4e9e" "#222831,#00adb5,#eeeeee"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatHex } from '../src/frontend/engine/color.js';
import { buildDark } from '../src/frontend/engine/dark.js';
import { cssVariables } from '../src/frontend/engine/css.js';
import { parsePalette } from '../src/frontend/engine/palette.js';
import { buildProposals } from '../src/frontend/engine/proposals.js';
import { buildSystem } from '../src/frontend/engine/system.js';
import texts from '../src/frontend/locales/en.js';
import { application, slide, summary, website } from '../src/frontend/mockups.js';

const SAMPLES = {
  Sober: '#1b2a41,#3d6b8e,#c9d3dc,#f4f6f8',
  Warm: '#7f2c1d,#d9622b,#f2b84b,#fff6e6',
  Pastel: '#b8e0d2,#eac4d5,#95b8d1,#fdfaf5',
  Dark: '#14121f,#5b3fd6,#19c2a0,#e8e6f5',
  'One blue': '#1f4e9e',
  'One yellow': '#f5b700',
  Grays: '#2b2b2b,#8a8a8a,#f2f2f2',
};

const given = process.argv.slice(2);
const palettes = given.length ? given.map((text) => [text, text]) : Object.entries(SAMPLES);
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function read(text) {
  const colors = parsePalette(text);
  if (!colors) { console.error('Not a palette: ' + text); process.exit(1); }
  return colors;
}

const variables = (system) => cssVariables(system).map(([name, rgb]) => `${name}:${formatHex(rgb)}`).join(';');
const strip = (colors) => `<div class="strip">${colors.map((rgb) => `<i title="${formatHex(rgb)}" style="background:${formatHex(rgb)}"></i>`).join('')}</div>`;

function proposals([name, text]) {
  const palette = read(text), all = buildProposals(palette);
  const grid = (version, change) => `<h3>${version}</h3><div class="grid">
${all.map(({ id, system }) => `<figure style="${variables(change(system))}"><figcaption><b>${texts.proposals[id].name}.</b> ${texts.proposals[id].about}</figcaption>${summary(texts.sample)}</figure>`).join('\n')}</div>`;
  return `<section><h2>${escape(name)}: proposals</h2><div class="strips">${strip(palette)}</div>${grid('Light', (system) => system)}${grid('Dark', buildDark)}</section>`;
}

function details([name, text]) {
  const palette = read(text), system = buildSystem(palette), dark = buildDark(system), { scales, charts } = system;
  const scale = (key) => strip(scales[key].steps.map((s) => s.rgb));
  const mockups = (version) => `<div class="grid" style="${variables(version)}">${website(texts.sample)}${application(texts.sample)}${slide(texts.sample)}</div>`;
  return `<section><h2>${escape(name)}</h2>
<div class="strips"><label>Input ${strip(palette)}</label><label>Primary ${scale('primary')}</label><label>Accent ${scale('accent')}</label><label>Grays ${scale('gray')}</label><label>Charts ${strip(charts)}</label><label>Dark charts ${strip(dark.charts)}</label></div>
${mockups(system)}${mockups(dark)}</section>`;
}

const style = `body{font:14px/1.45 system-ui,sans-serif;background:#ddd;color:#222;margin:0;padding:24px;min-width:1230px;box-sizing:border-box}
section{margin-bottom:36px}hr{margin:40px 0}h2{font-size:18px;margin:0 0 6px}.strips{display:flex;gap:18px;margin-bottom:10px;font-size:12px}.strip{display:flex;height:22px}.strip i{width:20px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}h3{font-size:14px;margin:12px 0 4px}.grid+.grid{margin-top:16px}figure{margin:0}figcaption{min-height:41px;margin-bottom:4px}`;
const mockupStyle = readFileSync(new URL('../src/frontend/mockups.css', import.meta.url), 'utf8');

const file = new URL('../dist/preview.html', import.meta.url);
mkdirSync(new URL('.', file), { recursive: true });
writeFileSync(file, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Coloryard engine preview</title><style>${style}${mockupStyle}</style></head><body>${palettes.map(proposals).join('\n')}<hr>${palettes.map(details).join('\n')}</body></html>`);
console.log(fileURLToPath(file));
