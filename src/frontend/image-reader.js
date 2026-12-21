// SPDX-License-Identifier: GPL-3.0-or-later
//
// From an image file to its pixels and its colors.
import { extractPalette } from './engine/image.js';

const MAX_SIDE = 2000; // to look for colors
const SHOWN_SIDE = 800;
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
  const width = image.naturalWidth || side, height = image.naturalHeight || side;
  const scale = scalable ? side / Math.max(width, height) : Math.min(1, side / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = smooth;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Resolves to { pixels, colors, url }: the pixels to pick from, what extractPalette
// finds in them, and a copy to show. Fails when the file is not a visible image.
export async function readImage(file) {
  const scalable = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name ?? '');
  const image = await decode(scalable ? new Blob([file], { type: 'image/svg+xml' }) : file);
  await pause(); // what follows keeps the page busy: let it show that it is working
  const canvas = drawOn(image, scalable ? SVG_SIDE : MAX_SIDE, { smooth: scalable, scalable });
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const colors = extractPalette(pixels);
  if (!colors.length) throw new Error('the image is empty');
  return { pixels, colors, url: drawOn(image, SHOWN_SIDE, { smooth: true, scalable }).toDataURL() };
}
