// SPDX-License-Identifier: GPL-3.0-or-later

// The image pixel for a position of the pointer, along one side of the screen. The page
// gets whole positions, fewer than the pixels when the desktop is scaled: they are spread
// so that the first and the last pixel can both be reached.
export const pixelAt = (position, positions, pixels) =>
  (positions > 1 ? Math.round(position * (pixels - 1) / (positions - 1)) : 0);
