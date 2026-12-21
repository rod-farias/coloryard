// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds the plain background of a logo and makes it transparent.
const SAME = 24; // difference per channel, of 255: JPEG noise stays below it
const MIN_PERIMETER = 0.5; // a logo may touch the edge, or have a line along it
const MIN_AREA = 0.3; // a photo can have a plain edge
const REACH = 2; // width in pixels of the soft contour of a shape

const apart = (data, i, color) => Math.max(Math.abs(data[i] - color[0]), Math.abs(data[i + 1] - color[1]), Math.abs(data[i + 2] - color[2]));

// Images are { data, width, height } with RGBA bytes, as a canvas gives them.
// Returns the background as [r, g, b], 0 to 255, or null: a photo, or already transparent.
export function findBackground({ data, width, height }) {
  const edge = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) edge.push(y * width, y * width + width - 1);
  const counts = new Map();
  for (const p of edge) {
    if (data[p * 4 + 3] < 250) continue;
    const key = data.subarray(p * 4, p * 4 + 3).join();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (!counts.size) return null;
  const color = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0].split(',').map(Number);
  const matches = (p) => data[p * 4 + 3] >= 250 && apart(data, p * 4, color) <= SAME;
  if (edge.filter(matches).length < edge.length * MIN_PERIMETER) return null;
  let area = 0;
  for (let p = 0; p < width * height; p++) if (matches(p)) area++;
  return area >= width * height * MIN_AREA ? color : null;
}

// All of that color goes, also inside the letters. A contour is a blend of the shape
// and the old background, which would leave a halo: it gets the color of the shape
// and is transparent in proportion. The given image is not modified.
export function removeBackground({ data, width, height }, color) {
  const out = new Uint8ClampedArray(data), distance = new Uint8Array(width * height);
  for (let p = 0; p < distance.length; p++) distance[p] = apart(data, p * 4, color);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    let touches = distance[p] <= SAME, far = p;
    for (let v = Math.max(0, y - REACH); v <= Math.min(height - 1, y + REACH); v++) {
      for (let u = Math.max(0, x - REACH); u <= Math.min(width - 1, x + REACH); u++) {
        const q = v * width + u;
        if (distance[q] <= SAME) touches = true;
        if (distance[q] > distance[far]) far = q;
      }
    }
    if (!touches) continue;
    // Plain background, or its noise beside a shape.
    if (distance[p] <= 8 || distance[far] <= SAME) { out[p * 4 + 3] = 0; continue; }
    const alpha = distance[p] / distance[far];
    for (let k = 0; k < 3; k++) out[p * 4 + k] = data[far * 4 + k];
    out[p * 4 + 3] = Math.round(data[p * 4 + 3] * alpha);
  }
  return { data: out, width, height };
}
