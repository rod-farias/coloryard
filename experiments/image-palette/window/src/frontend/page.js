// SPDX-License-Identifier: GPL-3.0-or-later
const $ = (id) => document.getElementById(id);
const log = (text) => { const item = document.createElement('li'); item.textContent = text; $('log').append(item); item.scrollIntoView({ block: 'nearest' }); tiny.log(text); };
const say = (text) => { $('status').textContent = text; };

await tiny.api.call('ready');
const style = document.createElement('link');
style.rel = 'stylesheet'; style.href = 'shared/src/frontend/mockups.css';
document.head.append(style);
const load = (path) => import('./shared/' + path);
const [{ extractPalette }, { findBackground, removeBackground }, { buildProposals }, { cssVariables }, { formatHex }, { colorDistance }, { summary }, { default: texts }] = await Promise.all([
  load('experiments/image-palette/extract.js'), load('experiments/image-palette/background.js'),
  load('src/frontend/engine/proposals.js'), load('src/frontend/engine/css.js'), load('src/frontend/engine/color.js'),
  load('src/frontend/engine/vision.js'), load('src/frontend/mockups.js'), load('src/frontend/locales/en.js')]);

const MAX_SIDE = 2000; // sampled, not blended, when larger
const SVG_SIDE = 800; // an SVG may have no size of its own, or a tiny one
const SHOWN_SIDE = 800;
const VISIBLE = 0.01; // from this distance the background of a logo shows on the page

const sample = summary(texts.sample).replace('<div class="m-cards">', '<div class="m-picture"><img alt=""></div><div class="m-cards">');

function pixels(image, side, smooth, grow = false) {
  const width = image.naturalWidth || image.width || side, height = image.naturalHeight || image.height || side;
  const scale = grow ? side / Math.max(width, height) : Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = smooth;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function toUrl({ data, width, height }) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
  return canvas.toDataURL();
}

async function decode(blob) {
  const url = URL.createObjectURL(blob), image = new Image();
  image.src = url;
  try { await image.decode(); } finally { URL.revokeObjectURL(url); }
  return image;
}

let shown = null; // the image on show: { url, cutUrl, background, systems }

function paint() {
  const { url, cutUrl, background, systems } = shown, cut = $('cut').checked;
  $('picture').src = cut ? cutUrl : url;
  $('proposals').replaceChildren(...systems.map(({ id, system }) => {
    const figure = document.createElement('figure');
    figure.innerHTML = `<figcaption>${texts.proposals[id].name}</figcaption>${sample}`;
    for (const [name, rgb] of cssVariables(system)) figure.style.setProperty(name, formatHex(rgb));
    figure.querySelector('.m-picture img').src = cut ? cutUrl : url;
    if (background && !cut && colorDistance(background, system.roles.background) > VISIBLE) {
      figure.className = 'framed';
      figure.style.setProperty('--own-background', formatHex(background));
    }
    return figure;
  }));
}

async function show(blob, name, route) {
  const start = performance.now();
  try {
    const svg = blob.type === 'image/svg+xml' || /\.svg$/i.test(name);
    const image = await decode(svg && blob.type !== 'image/svg+xml' ? new Blob([blob], { type: 'image/svg+xml' }) : blob);
    const full = pixels(image, svg ? SVG_SIDE : MAX_SIDE, svg, svg), colors = extractPalette(full);
    if (!colors.length) throw new Error('it has no visible pixels');
    const plain = findBackground(full), small = pixels(image, SHOWN_SIDE, true, svg);
    const [r, g, b] = plain?.map((v) => v / 255) ?? [];
    shown = {
      url: toUrl(small), cutUrl: plain && toUrl(removeBackground(small, plain)),
      background: plain && { r, g, b }, systems: buildProposals(colors.map(({ rgb }) => rgb)),
    };
    $('cut').checked = false;
    $('cut-label').hidden = !plain;
    $('colors').replaceChildren(...colors.map(({ hex }) => {
      const item = document.createElement('li'), swatch = document.createElement('i');
      swatch.style.background = hex;
      item.append(swatch, hex);
      return item;
    }));
    $('result').hidden = false;
    paint();
    const text = `${route}: ${name}, ${image.naturalWidth}x${image.naturalHeight}, ${blob.type || 'no type'}, ${Math.round(performance.now() - start)} ms, ${colors.map(({ hex }) => hex).join(' ')}`;
    say(name); log(text);
  } catch (error) {
    say(`This image could not be read: ${name}`);
    log(`${route}: ${name}, ${blob.type || 'no type'}, FAILED: ${error?.message || error}`);
  }
}

const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml' };
const fromBase64 = ({ name, base64 }) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: TYPES[name.split('.').pop().toLowerCase()] ?? '' });

// --- Button
$('choose').onclick = () => $('file').click();
$('file').onchange = () => {
  const [file] = $('file').files;
  if (file) show(file, file.name, 'button');
  $('file').value = ''; // so that the same file can be chosen again
};
$('cut').onchange = paint;

// --- Drop. Two routes, and the log tells which works on each system: the page gets the
// file itself, or tinyjs gives its path. The second only shows when the first did not.
let pageDrop = 0;
for (const name of ['dragenter', 'dragover']) addEventListener(name, (event) => { event.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', (event) => {
  event.preventDefault();
  document.body.classList.remove('over');
  const { files, types } = event.dataTransfer, [file] = files;
  if (file) { pageDrop = Date.now(); show(file, file.name, 'drop, page'); }
  else log(`drop, page: no file, only ${[...types].join(', ') || 'nothing'}`);
});
tiny.win.onDrop(async ([path]) => {
  document.body.classList.remove('over');
  await new Promise((done) => setTimeout(done, 300));
  if (Date.now() - pageDrop < 2000) { log('drop, tinyjs: also gave the path'); return; }
  try { const file = await (await tiny.files.fromDrop(path)).getFile(); show(file, file.name, 'drop, tinyjs'); }
  catch (error) { log('drop, tinyjs: FAILED: ' + (error?.message ?? error)); }
});

// --- Paste. The page first; what it cannot see is asked to tinyjs.
addEventListener('paste', async (event) => {
  event.preventDefault();
  const { files, types } = event.clipboardData, file = [...files].find(({ type }) => type.startsWith('image/')) ?? files[0];
  if (file) return show(file, file.name || 'pasted', 'paste, page');
  const seen = [...types].join(', ') || 'nothing';
  try {
    const { kind, file: other } = await tiny.api.call('readClipboard');
    if (other) return show(fromBase64(other), other.name, `paste, tinyjs (page saw ${seen})`);
    say('There is no image to paste'); log(`paste: no image; page saw ${seen}, tinyjs saw ${kind}`);
  } catch (error) { log('paste, tinyjs: FAILED: ' + (error?.message ?? error)); }
});

say('Ready');
