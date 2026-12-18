// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes dist/preview.html, to judge the engine by eye: the six proposals for each
// sample palette and, below, the palettes as they are, applied to a website, an
// application and a slide. Other colors can be given instead:
//   npm run preview -- "#1f4e9e" "#222831,#00adb5,#eeeeee"
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatHex, parseColor } from '../src/engine/color.js';
import { buildProposals } from '../src/engine/proposals.js';
import { buildSystem } from '../src/engine/system.js';
import texts from '../src/locales/en.js';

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
const kebab = (name) => name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function read(text) {
  return text.split(/[,\s]+(?![^(]*\))/).filter(Boolean).map((part) => {
    const rgb = parseColor(part);
    if (!rgb) { console.error('Not a color: ' + part); process.exit(1); }
    return rgb;
  });
}

const chart = (heights) => heights.map((h, i) => `<i style="height:${h}%;background:var(--chart-${i + 1})"></i>`).join('');

const variables = ({ roles, charts }) => [
  ...Object.entries(roles).map(([role, rgb]) => `--${kebab(role)}:${formatHex(rgb)}`),
  ...charts.map((rgb, i) => `--chart-${i + 1}:${formatHex(rgb)}`),
].join(';');
const strip = (colors) => `<div class="strip">${colors.map((rgb) => `<i title="${formatHex(rgb)}" style="background:${formatHex(rgb)}"></i>`).join('')}</div>`;

const site = `<div class="site"><nav><b>Northwind</b><span>Articles</span><span>Guides</span><a>Contact</a></nav>
<div class="hero"><h3>Ideas worth sharing</h3><p>Short, useful articles for curious people.</p><button>Start reading</button> <button class="outline">About us</button></div>
<div class="cards"><article><em>New</em><h4>Better mornings</h4><p>Small habits that last. <a>Read more</a></p></article><article><em class="accent">Popular</em><h4>City gardens</h4><p>Grow food on a balcony. <a>Read more</a></p></article></div></div>`;
const app = `<div class="app"><aside><b>Orders</b><span class="on">All orders</span><span>Customers</span><span>Reports</span></aside>
<main><div class="bar"><input value="Search orders" readonly><button>New order</button></div>
<table><tr><th>Order</th><th>Customer</th><th>Status</th></tr><tr><td>1041</td><td>A. Rivera</td><td><em class="success">Paid</em></td></tr><tr class="selected"><td>1042</td><td>L. Chen</td><td><em class="warning">Pending</em></td></tr><tr><td>1043</td><td>S. Okafor</td><td><em class="error">Failed</em></td></tr></table>
<p class="muted">3 of 128 orders</p><button class="error">Delete</button> <button class="success">Approve</button></main></div>`;
const slide = `<div class="slide"><h3>Sales grew in every region</h3><div class="body"><ul><li>Two new offices</li><li>Online sales up 18%</li><li>Costs stayed flat</li></ul><div class="chart">${chart([62, 88, 48, 74, 38, 56])}</div></div><footer><span>Annual review</span><span>7</span></footer></div>`;
// A bit of everything in little space, to compare proposals side by side.
const summary = `<div class="site"><nav><b>Northwind</b><span>Articles</span><a>Contact</a></nav>
<div class="hero"><h3>Ideas worth sharing</h3><p>Short, useful articles for curious people.</p><button>Start reading</button> <button class="accent">Subscribe</button></div>
<div class="cards"><article><em class="accent">Popular</em><h4>City gardens</h4><p>Grow food on a balcony. <a>Read more</a></p></article><article class="chart">${chart([62, 88, 48, 74, 38, 56])}</article></div></div>`;

function proposals([name, text]) {
  const palette = read(text);
  return `<section><h2>${escape(name)}: proposals</h2><div class="strips">${strip(palette)}</div><div class="mockups">
${buildProposals(palette).map(({ id, system }) => `<figure style="${variables(system)}"><figcaption><b>${texts.proposals[id].name}.</b> ${texts.proposals[id].about}</figcaption>${summary}</figure>`).join('\n')}</div></section>`;
}

function details([name, text]) {
  const palette = read(text), system = buildSystem(palette), { scales, charts } = system;
  return `<section style="${variables(system)}"><h2>${escape(name)}</h2>
<div class="strips"><label>Input ${strip(palette)}</label><label>Primary ${strip(scales.primary.steps.map((s) => s.rgb))}</label>
<label>Accent ${strip(scales.accent.steps.map((s) => s.rgb))}</label><label>Grays ${strip(scales.gray.steps.map((s) => s.rgb))}</label><label>Charts ${strip(charts)}</label></div>
<div class="mockups">${site}${app}${slide}</div></section>`;
}

const style = `*{box-sizing:border-box;margin:0}body{font:14px/1.45 system-ui,sans-serif;background:#ddd;color:#222;padding:24px;min-width:1230px}
section{margin-bottom:36px}hr{margin:40px 0}h2{font-size:18px;margin-bottom:6px}.strips{display:flex;gap:18px;margin-bottom:10px;font-size:12px}.strip{display:flex;height:22px}.strip i{width:20px}
.mockups{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;color:var(--text)}.mockups>div,figure>div{height:310px;overflow:hidden;background:var(--background);border-radius:6px}figure{color:var(--text)}figcaption{min-height:41px;color:#222;margin-bottom:4px}article.chart{height:auto;padding:12px 12px 0}
button{font:inherit;font-weight:600;border:0;border-radius:5px;padding:7px 14px;background:var(--primary-fill);color:var(--on-primary-fill)}a{color:var(--link);text-decoration:underline}em{font-style:normal;font-size:12px;font-weight:600;padding:2px 8px;border-radius:9px;background:var(--primary-soft);color:var(--on-primary-soft)}
${['accent', 'success', 'warning', 'error'].map((n) => `em.${n}{background:var(--${n}-soft);color:var(--on-${n}-soft)}button.${n}{background:var(--${n}-fill);color:var(--on-${n}-fill)}`).join('')}
.site nav{display:flex;gap:16px;padding:11px 18px;background:var(--surface);border-bottom:1px solid var(--border)}.site nav b{margin-right:auto}
.hero{padding:22px 18px}.hero h3{font-size:24px}.hero p{color:var(--text-muted);margin-bottom:12px}.outline{background:none;color:var(--link);box-shadow:inset 0 0 0 1px var(--border-strong)}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0 18px}article{background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:12px}article h4{margin-top:6px}
.app{display:flex}.app aside{width:118px;background:var(--surface);border-right:1px solid var(--border);padding:12px 8px;display:flex;flex-direction:column;gap:4px}.app aside *{padding:4px 8px;border-radius:4px}.on{background:var(--primary-soft);color:var(--on-primary-soft);font-weight:600}
main{flex:1;padding:12px}.bar{display:flex;gap:8px;margin-bottom:10px}input{flex:1;min-width:0;font:inherit;padding:5px 9px;background:var(--surface);color:var(--text-muted);border:1px solid var(--border-strong);border-radius:5px}
table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--border)}th,td{text-align:left;padding:7px 9px;border-bottom:1px solid var(--border)}th{color:var(--text-muted);font-size:12px}.selected{background:var(--primary-soft);color:var(--on-primary-soft)}.muted{color:var(--text-muted);font-size:12px;margin:8px 0}
.slide{background:var(--surface)!important;padding:20px 22px 12px;display:flex;flex-direction:column;border-top:10px solid var(--primary)}.slide h3{font-size:22px}.body{flex:1;display:flex;gap:16px;align-items:center;font-size:15px}.body ul{padding-left:18px;flex:1}li::marker{color:var(--accent)}.chart{flex:1;height:160px;display:flex;align-items:flex-end;gap:7px;border-bottom:1px solid var(--border-strong)}.chart i{flex:1}.slide footer{display:flex;justify-content:space-between;color:var(--text-muted);font-size:12px}`;

const file = new URL('../dist/preview.html', import.meta.url);
mkdirSync(new URL('.', file), { recursive: true });
writeFileSync(file, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Coloryard engine preview</title><style>${style}</style></head><body>${palettes.map(proposals).join('\n')}<hr>${palettes.map(details).join('\n')}</body></html>`);
console.log(fileURLToPath(file));
