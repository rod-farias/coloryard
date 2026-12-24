// SPDX-License-Identifier: GPL-3.0-or-later
//
// From an image file to its pixels and its colors.
import { findBackground, removeBackground } from './engine/background.js';
import { extractPalette } from './engine/image.js';
import { shrink } from './engine/shrink.js';

const MAX_SIDE = 2000; // to look for colors
const SHOWN_SIDE = 800;
const MOCKUP_HEIGHT = 320; // twice the place that mockups.css leaves, for dense screens
const SVG_SIDE = 800; // an SVG may have no size of its own, or a tiny one

const pause = () => new Promise((done) => { setTimeout(done, 30); });

async function decode(blob) {
  const url = URL.createObjectURL(blob), image = new Image();
  image.src = url;
  try { await image.decode(); } finally { URL.revokeObjectURL(url); }
  return image;
}

// Draws the image so that its longest side is `side`, or its own size if it is smaller
// and not `scalable`. Without `smooth` pixels are skipped, not mixed, so every color is
// one of the image.
function drawOn(image, side, { smooth, scalable }) {
  const width = image.naturalWidth || image.width || side, height = image.naturalHeight || image.height || side;
  const scale = scalable ? side / Math.max(width, height) : Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = smooth;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toCanvas = ({ data, width, height }) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0);
  return canvas;
};

const allPixels = (canvas) => canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);

function withoutBackground(canvas, background) {
  return toCanvas(removeBackground(allPixels(canvas), background));
}

// A copy of the canvas whose longest side is at most `side`, with soft edges.
export function smaller(canvas, side) {
  const scale = side / Math.max(canvas.width, canvas.height);
  if (scale >= 1) return canvas;
  const width = Math.max(1, Math.round(canvas.width * scale)), height = Math.max(1, Math.round(canvas.height * scale));
  return toCanvas(shrink(allPixels(canvas), width, height));
}

// Resolves to:
//   pixels, colors   the pixels to pick from, and what extractPalette finds in them
//   url              a copy to show
//   background       the color of its plain background, or null
//   canvas, cut      a smaller copy for the mockups, and the same without background
// Fails when the file is not a visible image.
export async function readImage(file) {
  const scalable = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name ?? '');
  const image = await decode(scalable ? new Blob([file], { type: 'image/svg+xml' }) : file);
  await pause(); // what follows keeps the page busy: let it show that it is working
  const canvas = drawOn(image, scalable ? SVG_SIDE : MAX_SIDE, { smooth: scalable, scalable });
  const pixels = allPixels(canvas);
  const colors = extractPalette(pixels);
  if (!colors.length) throw new Error('the image is empty');
  const shown = smaller(canvas, SHOWN_SIDE);
  const small = smaller(canvas, Math.min(1, MOCKUP_HEIGHT / canvas.height) * Math.max(canvas.width, canvas.height));
  const found = findBackground(pixels), [r, g, b] = found?.map((value) => value / 255) ?? [];
  return {
    pixels, colors, url: shown.toDataURL(),
    background: found && { r, g, b }, canvas: small, cut: found && withoutBackground(small, found),
  };
}
