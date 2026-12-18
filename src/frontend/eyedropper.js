// SPDX-License-Identifier: GPL-3.0-or-later
//
// Fullscreen page that shows a frozen image of the screen with a magnifier.
import { formatHex } from './engine/color.js';
import { getLocale } from './language.js';

const LENS = 220; // side of the magnifier, in CSS pixels
const GAP = 24; // from the pointer to the magnifier
const MIN_CELLS = 5, MAX_CELLS = 41; // image pixels across the magnifier: always odd
const FULLSCREEN_FRAMES = 180; // how long to wait for the window to grow
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const $ = (id) => document.getElementById(id);
const image = $('screen').getContext('2d', { willReadFrequently: true });
const zoom = $('zoom').getContext('2d');

let pixels = null; // RGBA bytes of the frozen image
let width = 0, height = 0, dpr = 1;
let x = 0, y = 0; // selected image pixel
let cells = 11;
let active = false, scheduled = false;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function selected() {
  const [r, g, b] = pixels.subarray((y * width + x) * 4);
  return formatHex({ r: r / 255, g: g / 255, b: b / 255 });
}

function drawLens() {
  const side = zoom.canvas.width, half = (cells - 1) / 2, size = side / cells;
  zoom.imageSmoothingEnabled = false;
  zoom.fillStyle = '#000';
  zoom.fillRect(0, 0, side, side);
  zoom.drawImage(image.canvas, x - half, y - half, cells, cells, 0, 0, side, side);
  zoom.strokeStyle = '#8886';
  zoom.lineWidth = 1;
  zoom.beginPath();
  for (let i = 1; i < cells; i++) {
    zoom.moveTo(i * size, 0); zoom.lineTo(i * size, side);
    zoom.moveTo(0, i * size); zoom.lineTo(side, i * size);
  }
  zoom.stroke();
  for (const [style, line] of [['#000', 3], ['#fff', 1]]) {
    zoom.strokeStyle = style;
    zoom.lineWidth = line;
    zoom.strokeRect(half * size, half * size, size, size);
  }
  $('hex').textContent = $('chip').style.background = selected();
}

// Beside the pointer, on the side where it fits.
function placeLens() {
  const box = $('lens').getBoundingClientRect();
  const beside = (position, length, room) => (position + GAP + length > room ? position - GAP - length : position + GAP);
  $('lens').style.transform = `translate(${beside(x / dpr, box.width, innerWidth)}px, ${beside(y / dpr, box.height, innerHeight)}px)`;
}

function redraw() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    if (!active) return;
    drawLens();
    placeLens();
  });
}

function moveTo(newX, newY) {
  x = Math.max(0, Math.min(width - 1, Math.floor(newX)));
  y = Math.max(0, Math.min(height - 1, Math.floor(newY)));
  redraw();
}

async function freeze({ grant, region }) {
  const file = await (await tiny.files.fromGrant(grant)).getFile();
  const bitmap = await createImageBitmap(file, region.x, region.y, region.width, region.height);
  ({ width, height } = region);
  dpr = devicePixelRatio;
  Object.assign(image.canvas, { width, height });
  image.canvas.style.width = width / dpr + 'px';
  image.canvas.style.height = height / dpr + 'px';
  image.drawImage(bitmap, 0, 0);
  bitmap.close();
  pixels = image.getImageData(0, 0, width, height).data;
  zoom.canvas.width = zoom.canvas.height = Math.round(LENS * dpr);
  zoom.canvas.style.width = zoom.canvas.style.height = LENS + 'px';
  $('help').textContent = getLocale().ui.eyedropperHelp;
  if (!await tiny.api.call('eyedropperFrozen')) return clear();
  // Placed before the window has its final size, the magnifier would jump.
  for (let i = 0; i < FULLSCREEN_FRAMES && innerWidth * dpr < width - 1; i++) await nextFrame();
  const pointer = await tiny.api.call('eyedropperPointer');
  active = true;
  moveTo(pointer.x, pointer.y);
  await nextFrame();
  await nextFrame();
  if (active) $('lens').style.visibility = 'visible';
}

function clear() {
  active = false;
  $('lens').style.visibility = 'hidden';
  image.clearRect(0, 0, width, height);
  pixels = null;
}

async function finish(result) {
  clear();
  // Let the empty page be painted before hiding it, or the next time starts with a
  // flash of this image.
  await nextFrame();
  await nextFrame();
  await tiny.api.call('eyedropperDone', result);
}
const choose = () => { if (active) finish({ hex: selected() }); };

addEventListener('mousemove', (event) => { if (active) moveTo(event.clientX * dpr, event.clientY * dpr); });
addEventListener('click', choose);
addEventListener('contextmenu', (event) => event.preventDefault());
addEventListener('wheel', (event) => {
  event.preventDefault();
  cells = Math.max(MIN_CELLS, Math.min(MAX_CELLS, cells + Math.sign(event.deltaY) * 2));
  redraw();
}, { passive: false });
addEventListener('keydown', (event) => {
  if (!active) return;
  const arrow = ARROWS[event.key], step = event.shiftKey ? 10 : 1;
  if (arrow) {
    event.preventDefault();
    moveTo(x + arrow[0] * step, y + arrow[1] * step);
  } else if (event.key === 'Enter') choose();
  else if (event.key === 'Escape') finish({});
});

tiny.api.on('freeze', (message) => freeze(message).catch((error) => finish({ error: String(error) })));
tiny.api.call('eyedropperLoaded');
