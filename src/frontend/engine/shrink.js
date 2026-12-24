// SPDX-License-Identifier: GPL-3.0-or-later
//
// Makes an image smaller by averaging the pixels that each new pixel covers, so that
// edges stay soft. Browsers may skip pixels instead (WebKitGTK does in a canvas), which
// leaves edges in steps.

// For each new pixel along one side: the old pixels it covers and how much of each.
function spans(from, to) {
  const ratio = from / to, result = [];
  for (let i = 0; i < to; i++) {
    const start = i * ratio, end = start + ratio, parts = [];
    for (let k = Math.floor(start); k < Math.min(from, Math.ceil(end)); k++) {
      parts.push(k, (Math.min(end, k + 1) - Math.max(start, k)) / ratio);
    }
    result.push(parts);
  }
  return result;
}

// Images are { data, width, height } with RGBA bytes, as a canvas gives them. Returns a
// new one of `width` × `height`, no larger than the old one. Colors are weighted by their
// opacity, so that a transparent background does not darken the edges.
export function shrink(image, width, height) {
  const { data } = image, across = spans(image.width, width), down = spans(image.height, height);
  const rows = new Float64Array(width * image.height * 4); // only the width shrunk
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < width; x++) {
      const parts = across[x], out = (y * width + x) * 4;
      for (let j = 0; j < parts.length; j += 2) {
        const i = (y * image.width + parts[j]) * 4, weight = parts[j + 1], alpha = data[i + 3] * weight;
        rows[out] += data[i] * alpha;
        rows[out + 1] += data[i + 1] * alpha;
        rows[out + 2] += data[i + 2] * alpha;
        rows[out + 3] += alpha;
      }
    }
  }
  const result = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const parts = down[y];
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < parts.length; j += 2) {
        const i = (parts[j] * width + x) * 4, weight = parts[j + 1];
        r += rows[i] * weight;
        g += rows[i + 1] * weight;
        b += rows[i + 2] * weight;
        a += rows[i + 3] * weight;
      }
      const out = (y * width + x) * 4;
      if (a > 0) [result[out], result[out + 1], result[out + 2]] = [r / a, g / a, b / a];
      result[out + 3] = a;
    }
  }
  return { data: result, width, height };
}
