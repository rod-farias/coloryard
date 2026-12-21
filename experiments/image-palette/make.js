// SPDX-License-Identifier: GPL-3.0-or-later
//
// Checks extract.js on logos with known colors and writes out/index.html with the
// result for every image. Needs ImageMagick, and Inkscape for SVG files.
//   node make.js [folder with images]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { formatHex, parseHex, rgbToOklch } from '../../src/frontend/engine/color.js';
import { cssVariables } from '../../src/frontend/engine/css.js';
import { buildProposals } from '../../src/frontend/engine/proposals.js';
import { colorDistance } from '../../src/frontend/engine/vision.js';
import texts from '../../src/frontend/locales/en.js';
import { summary } from '../../src/frontend/mockups.js';
import { findBackground, removeBackground } from './background.js';
import { extractPalette } from './extract.js';
import { decode, encode, out, run } from './images.js';

// --- Logos with known colors: name -> [expected colors, ImageMagick arguments]
const text = (color, at, words, size = 60) => ['-fill', color, '-pointsize', String(size), '-annotate', at, words];
const canvas = (color) => ['-size', '600x300', 'xc:' + color];
const LOGOS = {
  'text-on-white.png': [['#ffffff', '#1f4e9e'], [...canvas('#ffffff'), ...text('#1f4e9e', '+60+170', 'Coloryard')]],
  'transparent.png': [['#1f4e9e', '#f5b700'], [...canvas('none'), '-fill', '#f5b700', '-draw', 'circle 110,150 110,90', ...text('#1f4e9e', '+190+170', 'Coloryard')]],
  'small-red.png': [['#ffffff', '#5a6470', '#d7263d'], [...canvas('#ffffff'), '-fill', '#5a6470', '-draw', 'rectangle 60,60 420,240', '-fill', '#d7263d', '-draw', 'circle 480,220 480,208']],
  'five-colors.png': [['#222831', '#00adb5', '#ff5722', '#eeeeee', '#7b2cbf'], [...canvas('#eeeeee'), '-fill', '#222831', '-draw', 'rectangle 40,40 200,260', '-fill', '#00adb5', '-draw', 'circle 300,150 300,80', '-fill', '#ff5722', '-draw', 'circle 460,100 460,60', ...text('#7b2cbf', '+400+230', 'Yard')]],
  'one-color.png': [['#0b6e4f'], [...canvas('none'), ...text('#0b6e4f', '+60+170', 'Coloryard')]],
  'thin-text.png': [['#fdfaf5', '#7f2c1d'], [...canvas('#fdfaf5'), ...text('#7f2c1d', '+60+150', 'a thin and small text', 18)]],
  'cropped.png': [['#ffffff', '#2a9d8f'], [...canvas('#ffffff'), '-fill', '#2a9d8f', '-draw', 'circle 300,150 300,70', '-fill', '#222831', '-draw', 'rectangle 596,0 599,299', '-draw', 'rectangle 0,297 599,299']],
  // A small white takes the place of one of two similar greens, but not of a color of its own.
  'white-among-alike.png': [['#02bba0', '#064761', '#bdd4d7', '#00e7ac', '#ffffff'], [...canvas('#bdd4d7'), '-fill', '#064761', '-draw', 'rectangle 0,0 250,299', '-fill', '#02bba0', '-draw', 'rectangle 251,0 400,150', '-fill', '#04928d', '-draw', 'rectangle 401,0 500,150', '-fill', '#00e7ac', '-draw', 'rectangle 501,0 599,150', '-fill', '#ffffff', '-draw', 'rectangle 300,200 390,260']],
  'white-among-distinct.png': [['#222831', '#00adb5', '#ff5722', '#f5b700', '#7b2cbf'], [...canvas('#222831'), '-fill', '#00adb5', '-draw', 'rectangle 0,0 150,150', '-fill', '#ff5722', '-draw', 'rectangle 151,0 300,150', '-fill', '#f5b700', '-draw', 'rectangle 301,0 450,150', '-fill', '#7b2cbf', '-draw', 'rectangle 451,0 599,150', '-fill', '#ffffff', '-draw', 'rectangle 300,200 390,260']],
  'compressed.jpg': [['#ffffff', '#1f4e9e', '#f5b700'], [...canvas('#ffffff'), '-fill', '#f5b700', '-draw', 'circle 110,150 110,90', ...text('#1f4e9e', '+190+170', 'Coloryard'), '-quality', '70']],
};

function read(file) {
  const image = decode(file), start = performance.now();
  return { file, image, colors: extractPalette(image), ms: Math.round(performance.now() - start) };
}

let failures = 0;
const made = Object.entries(LOGOS).map(([name, [expected, args]]) => {
  const file = join(out, 'made', name);
  run('convert', [...args, file]);
  const result = read(file), found = result.colors.map(({ hex }) => hex);
  // JPEG changes the colors a little, so there the nearest one is enough.
  const tolerance = name.endsWith('.jpg') ? 0.02 : 0;
  const good = found.length === expected.length && expected.every((hex) => found.some((other) =>
    (tolerance ? colorDistance(parseHex(hex), parseHex(other)) <= tolerance : hex === other)));
  if (!good) failures++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${name}  expected ${expected.join(' ')}  found ${found.join(' ')}`);
  return { ...result, note: good ? 'As expected' : 'Expected ' + expected.join(' ') };
});

const folder = process.argv[2];
const given = !folder ? [] : readdirSync(folder).filter((n) => /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(n)).sort().map((name) => {
  const result = read(join(folder, name));
  console.log(`${name}  ${result.ms} ms  ${result.colors.map((c) => `${c.hex} (${(c.share * 100).toFixed(1)} %)`).join('  ')}`);
  return result;
});

// --- Page. The images are embedded, small, so it is a single file.
const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const variables = (system) => cssVariables(system).map(([name, rgb]) => `${name}:${formatHex(rgb)}`).join(';');
// The image goes inside every sample too, to see whether the palette suits it. It sits
// on the page background, as a logo would. The data is written once, in the style.
const sample = summary(texts.sample).replace('<div class="m-cards">', '<div class="m-picture"><img alt=""></div><div class="m-cards">');
// Three ways to place a logo that has a background on a page of another color.
function backgrounds(image, id, system) {
  const color = findBackground(image);
  if (!color) return '';
  const cut = encode(removeBackground(image, color), 'png:-', ['-resize', '420x300>']).toString('base64');
  const ways = { 'As it is': '', 'Framed, with its own background': 'framed', 'Background made transparent': 'cut' };
  return `<style>#${id} .cut img{content:url(data:image/png;base64,${cut})}#${id} .framed img{background:rgb(${color.join(' ')})}</style>
<h3>Its background, rgb(${color.join(' ')}), on a page of another color</h3><div class="grid">${Object.entries(ways).map(([name, kind]) =>
    `<figure class="${kind}" style="${variables(system)}"><figcaption>${name}</figcaption>${sample}</figure>`).join('')}</div>`;
}
function section({ file, image, colors, ms, note }, index) {
  const source = /\.svg$/i.test(file) ? join(out, 'svg-' + basename(file) + '.png') : file;
  const small = run('convert', [source + '[0]', '-auto-orient', '-resize', '420x300>', 'png:-']).toString('base64');
  const dots = colors.map(({ at, hex, rgb }, i) => `<b style="left:${at[0] / image.width * 100}%;top:${at[1] / image.height * 100}%;background:${hex};color:${rgbToOklch(rgb).l > 0.65 ? '#000' : '#fff'}">${i + 1}</b>`).join('');
  const swatches = colors.map(({ hex, share }, i) => `<li><i style="background:${hex}"></i>${i + 1}. <code>${hex}</code> ${(share * 100).toFixed(1)} %</li>`).join('');
  const id = `${note ? 'made' : 'given'}-${index}`, systems = colors.length ? buildProposals(colors.map(({ rgb }) => rgb)) : [];
  const proposals = systems.map(({ id, system }) =>
    `<figure style="${variables(system)}"><figcaption>${texts.proposals[id].name}</figcaption>${sample}</figure>`).join('');
  return `<section id="${id}"><style>#${id} img{content:url(data:image/png;base64,${small})}</style><h2>${escape(basename(file))}</h2><p>${note ? escape(note) + '. ' : ''}${image.width} × ${image.height}, ${ms} ms</p>
<div class="top"><div class="image"><img alt="">${dots}</div><ul>${swatches}</ul></div><div class="grid">${proposals}</div>${note || !systems.length ? '' : backgrounds(image, id, systems.at(-1).system)}</section>`;
}
const css = `body{font:14px/1.45 system-ui,sans-serif;background:#ddd;color:#222;margin:0 auto;padding:24px;width:1280px}section{margin-bottom:44px}h2{margin:0;font-size:18px}p{margin:0 0 8px}
.top{display:flex;gap:28px;align-items:center;margin-bottom:12px}.image{position:relative;background:repeating-conic-gradient(#bbb 0 25%,#eee 0 50%) 0/16px 16px}.image img{display:block}
.image b{position:absolute;width:20px;height:20px;margin:-11px;border:1px solid #fff;outline:1px solid #000;border-radius:50%;text-align:center;font-size:12px;line-height:20px}
ul{list-style:none;padding:0;margin:0}li{display:flex;gap:10px;align-items:center}li i{width:90px;height:40px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}figure{margin:0}
.grid .mockup{height:480px}.m-picture{height:160px;margin:0 18px 14px;display:flex}.m-picture img{max-width:100%;max-height:100%;margin:auto}
h3{margin:18px 0 6px}.grid h3{margin:0}.framed .m-picture img{padding:10px;border:1px solid var(--color-border-strong);border-radius:8px}`;
const mockups = readFileSync(new URL('../../src/frontend/mockups.css', import.meta.url), 'utf8');
writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Palettes from images</title><style>${mockups}${css}</style></head><body>
${given.map(section).join('\n')}<hr><h1>Made for the test</h1>${made.map(section).join('\n')}</body></html>`);
console.log(join(out, 'index.html'));
process.exitCode = failures ? 1 : 0;
