// 256x256 known colors. The overlay finds them in the capture and compares.
const PATTERN_SIZE = 256;
function patternColors() {
  const out = new Uint8Array(PATTERN_SIZE * PATTERN_SIZE * 3);
  let s = 7;
  for (let i = 0; i < out.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; out[i] = s >>> 16; }
  return out;
}
function checkPattern(pixels, width, height) {
  const c = patternColors(), N = PATTERN_SIZE;
  const same = (p, k) => pixels[p * 4] === c[k * 3] && pixels[p * 4 + 1] === c[k * 3 + 1] && pixels[p * 4 + 2] === c[k * 3 + 2];
  for (let y = 0; y + N <= height; y++) for (let x = 0; x + N <= width; x++) {
    const p = y * width + x;
    if (!same(p, 0) || !same(p + 1, 1) || !same(p + 2, 2)) continue;
    let exact = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) exact += same(p + j * width + i, j * N + i);
    return { found: true, x, y, exact, total: N * N };
  }
  return { found: false }; // covered, or resampled by fractional scaling
}
