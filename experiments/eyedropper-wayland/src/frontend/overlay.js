const $ = (id) => document.getElementById(id);
const screenCanvas = $('screen');
const base = screenCanvas.getContext('2d', { willReadFrequently: true });
const zoomCanvas = $('zoom');
const lensCtx = zoomCanvas.getContext('2d');
const LENS = 220;
zoomCanvas.width = zoomCanvas.height = LENS;

let pixels = null;
let width = 0, height = 0, dpr = 1;
let x = 0, y = 0;      // selected image pixel
let cells = 11;        // odd number of image pixels across the lens
let shownAt = 0, lensShown = false;
let active = false, scheduled = false;
const frames = [];     // timestamps of drawn frames, for the measurement

function hexAt(px, py) {
  const i = (py * width + px) * 4;
  return '#' + [0, 1, 2].map((c) => pixels[i + c].toString(16).padStart(2, '0')).join('');
}

function draw(now) {
  scheduled = false;
  if (!active) return;
  frames.push(now);
  const half = (cells - 1) / 2, size = LENS / cells;
  lensCtx.imageSmoothingEnabled = false;
  lensCtx.fillStyle = '#000';
  lensCtx.fillRect(0, 0, LENS, LENS);
  lensCtx.drawImage(screenCanvas, x - half, y - half, cells, cells, 0, 0, LENS, LENS);
  lensCtx.strokeStyle = '#8886';
  lensCtx.beginPath();
  for (let i = 1; i < cells; i++) {
    lensCtx.moveTo(i * size, 0); lensCtx.lineTo(i * size, LENS);
    lensCtx.moveTo(0, i * size); lensCtx.lineTo(LENS, i * size);
  }
  lensCtx.stroke();
  lensCtx.strokeStyle = '#000'; lensCtx.lineWidth = 3;
  lensCtx.strokeRect(half * size, half * size, size, size);
  lensCtx.strokeStyle = '#fff'; lensCtx.lineWidth = 1;
  lensCtx.strokeRect(half * size, half * size, size, size);
  const hex = hexAt(x, y);
  $('hex').textContent = hex; $('chip').style.background = hex;
  // Keep the lens beside the pointer and inside the screen.
  const cx = x / dpr, cy = y / dpr, box = $('lens').getBoundingClientRect();
  const lx = cx + 24 + box.width > innerWidth ? cx - 24 - box.width : cx + 24;
  const ly = cy + 24 + box.height > innerHeight ? cy - 24 - box.height : cy + 24;
  $('lens').style.transform = `translate(${lx}px, ${ly}px)`;
}
function redraw() { if (!scheduled) { scheduled = true; requestAnimationFrame(draw); } }
function moveTo(nx, ny) {
  x = Math.max(0, Math.min(width - 1, Math.floor(nx)));
  y = Math.max(0, Math.min(height - 1, Math.floor(ny)));
  redraw();
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

tiny.api.on('freeze', async ({ grant }) => {
  active = false;
  try {
    const file = await (await tiny.files.fromGrant(grant)).getFile();
    const img = await createImageBitmap(file);
    width = screenCanvas.width = img.width;
    height = screenCanvas.height = img.height;
    base.drawImage(img, 0, 0);
    img.close();
    pixels = base.getImageData(0, 0, width, height).data;
    const pattern = checkPattern(pixels, width, height);
    $('lens').style.visibility = 'hidden';
    await tiny.api.call('overlayReady');
    let last = 0;
    for (let i = 0; i < 180 && (innerWidth !== last || innerWidth <= 800); i++) { last = innerWidth; await nextFrame(); }
    // Image pixels per CSS pixel. Not devicePixelRatio: it is rounded under fractional scaling.
    dpr = width / innerWidth;
    screenCanvas.style.width = innerWidth + 'px';
    screenCanvas.style.height = height / dpr + 'px';
    active = true; frames.length = 0;
    await nextFrame(); await nextFrame();
    shownAt = performance.now(); lensShown = false;
    await tiny.api.call('overlayVisible', { innerWidth, innerHeight, devicePixelRatio, width, height, pattern });
  } catch (e) {
    active = false;
    await tiny.api.call('cancel', { message: 'Overlay failed: ' + e });
  }
});

function frameStats() {
  const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b);
  return { count: frames.length, medianMs: gaps[gaps.length >> 1], p95Ms: gaps[Math.floor(gaps.length * .95)] };
}
async function finish(method, args) {
  if (!active) return;
  active = false;
  // Paint an empty overlay before hiding, or the next opening flashes this capture.
  $('lens').style.visibility = 'hidden';
  base.clearRect(0, 0, width, height);
  pixels = null;
  await nextFrame(); await nextFrame();
  tiny.api.call(method, args);
}
// Wayland hides the global pointer, so the lens waits for the first pointer event.
function onPointer(e) {
  if (!active) return;
  moveTo(e.clientX * dpr, e.clientY * dpr);
  if (lensShown) return;
  lensShown = true;
  requestAnimationFrame(() => { $('lens').style.visibility = 'visible'; });
  tiny.api.call('lensVisible', { afterMs: Math.round(performance.now() - shownAt) });
}
addEventListener('mousemove', onPointer);
addEventListener('mouseover', onPointer);
addEventListener('click', () => finish('pick', { hex: active && hexAt(x, y), frames: frameStats() }));
addEventListener('wheel', (e) => {
  e.preventDefault();
  cells = Math.max(5, Math.min(41, cells + Math.sign(e.deltaY) * 2)); redraw();
}, { passive: false });
addEventListener('keydown', (e) => {
  const step = e.shiftKey ? 10 : 1;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (d && active) { e.preventDefault(); moveTo(x + d[0] * step, y + d[1] * step); }
  if (e.key === 'Escape') finish('cancel', {});
  if (e.key === 'Enter') finish('pick', { hex: active && hexAt(x, y), frames: frameStats() });
});
