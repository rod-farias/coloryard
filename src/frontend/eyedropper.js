// SPDX-License-Identifier: GPL-3.0-or-later
//
// Fullscreen page that shows a frozen image of the screen with a magnifier.
import { formatHex } from './engine/color.js';
import { averageColor } from './engine/palette.js';
import { fillGaps, GAP_ROWS } from './gaps.js';
import { getLocale } from './language.js';
import { pixelAt, positionsAlong } from './pointer.js';

const LENS = 220; // side of the magnifier, in CSS pixels
const GAP = 24; // from the pointer to the magnifier
const MIN_CELLS = 5, MAX_CELLS = 41; // image pixels across the magnifier: always odd
const FULLSCREEN_FRAMES = 180; // how long to wait for the window to grow
const POINTER_WAIT_MS = 250; // on Wayland, for the pointer to show where it is; GNOME took up to 110
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const $ = (id) => document.getElementById(id);
const image = $('screen').getContext('2d', { willReadFrequently: true });
const zoom = $('zoom').getContext('2d');

let width = 0, height = 0, dpr = 1;
let x = 0, y = 0; // selected image pixel
let cells = 11;
let area = Number(localStorage.getItem('eyedropperArea')) || 1; // side of the averaged square: 1, 3 or 5
let max = 1; // how many colors can be picked
let picked = []; // HEX values chosen so far, when there are several
let active = false, scheduled = false;
let pointerSeen = false;

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function selected() {
  const half = (area - 1) / 2;
  const left = Math.max(0, x - half), top = Math.max(0, y - half);
  const right = Math.min(width, x + half + 1), bottom = Math.min(height, y + half + 1);
  return formatHex(averageColor(image.getImageData(left, top, right - left, bottom - top).data));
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
    const start = (half - (area - 1) / 2) * size;
    zoom.strokeRect(start, start, area * size, area * size);
  }
  $('hex').textContent = $('chip').style.background = selected();
  $('area').textContent = area > 1 ? `${area}×${area}` : '';
}

function drawPicked() {
  $('picked').replaceChildren(...picked.map((hex) => {
    const chip = document.createElement('i');
    chip.style.background = hex;
    return chip;
  }));
  const { ui } = getLocale();
  $('help').textContent = picked.length ? ui.eyedropperPicked : ui.eyedropperHelp + (max > 1 ? '\n' + ui.eyedropperMore : '');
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

async function freeze({ grant, region, viewWidth, scale, max: most }) {
  max = most;
  picked = [];
  const file = await (await tiny.files.fromGrant(grant)).getFile();
  const bitmap = await createImageBitmap(file, region.x, region.y, region.width, region.height);
  ({ width, height } = region);
  // On X11 above 96 DPI, WebKit enlarges the page, and its devicePixelRatio, but tinyjs
  // keeps the scale of the screen: then the screen is narrower in CSS pixels than tinyjs
  // says. The hidden window cannot measure it: its page has no width yet. `scale` comes
  // only on X11.
  const pageZoom = scale ? devicePixelRatio / scale : 1;
  // With fractional scaling, devicePixelRatio is rounded up on Wayland.
  const ratio = width / (viewWidth / pageZoom);
  dpr = Math.abs(ratio - devicePixelRatio) < .01 ? devicePixelRatio : ratio;
  Object.assign(image.canvas, { width, height });
  image.canvas.style.width = width / dpr + 'px';
  image.canvas.style.height = height / dpr + 'px';
  image.drawImage(bitmap, 0, 0);
  bitmap.close();
  const top = Math.max(0, height - GAP_ROWS), last = image.getImageData(0, top, width, height - top);
  if (fillGaps(last.data, width)) image.putImageData(last, 0, top);
  zoom.canvas.width = zoom.canvas.height = Math.round(LENS * dpr);
  zoom.canvas.style.width = zoom.canvas.style.height = LENS + 'px';
  drawPicked();
  if (!await tiny.api.call('eyedropperFrozen')) return clear();
  // Placed before the window has its final size, the magnifier would jump.
  for (let i = 0; i < FULLSCREEN_FRAMES && innerWidth * dpr < width - 1; i++) await nextFrame();
  const pointer = await tiny.api.call('eyedropperPointer');
  pointerSeen = !!pointer;
  active = true;
  // Wayland only tells where the pointer is when it moves or enters the window. If it
  // does not, start in the middle, so that the arrow keys are of use.
  for (const start = performance.now(); active && !pointerSeen && performance.now() - start < POINTER_WAIT_MS;) await nextFrame();
  if (!active) return;
  if (pointer) moveTo(pointer.x, pointer.y); else if (!pointerSeen) moveTo(width / 2, height / 2);
  await nextFrame();
  await nextFrame();
  if (active) $('lens').style.visibility = 'visible';
}

function clear() {
  active = false;
  $('lens').style.visibility = 'hidden';
  image.clearRect(0, 0, width, height);
}

async function finish(result) {
  clear();
  // Let the empty page be painted before hiding it, or the next time starts with a
  // flash of this image.
  await nextFrame();
  await nextFrame();
  await tiny.api.call('eyedropperDone', result);
}

// With `more`, keeps the color and waits for the next one.
function choose(more) {
  if (!active) return;
  const hex = selected();
  if (!picked.includes(hex)) picked.push(hex);
  if (!more || picked.length >= max) return finish({ hexes: picked });
  drawPicked();
  redraw();
}

function follow(event) {
  if (!active) return;
  pointerSeen = true;
  moveTo(pixelAt(event.clientX, positionsAlong(width, dpr), width), pixelAt(event.clientY, positionsAlong(height, dpr), height));
}
addEventListener('mousemove', follow);
addEventListener('mouseover', (event) => { if (!pointerSeen) follow(event); });
addEventListener('click', (event) => {
  if (!pointerSeen) follow(event);
  choose(event.shiftKey);
});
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
  } else if (event.key === 'Enter') {
    if (picked.length && !event.shiftKey) finish({ hexes: picked }); else choose(event.shiftKey);
  } else if (event.key === 'Backspace') {
    picked.pop();
    drawPicked();
    redraw();
  } else if (['1', '3', '5'].includes(event.key)) {
    area = Number(event.key);
    localStorage.setItem('eyedropperArea', area);
    redraw();
  } else if (event.key === 'Escape') finish({});
});

tiny.api.on('freeze', (message) => freeze(message).catch((error) => finish({ error: String(error) })));
tiny.api.call('eyedropperLoaded');
