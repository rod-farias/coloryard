// SPDX-License-Identifier: GPL-3.0-or-later

// The image pixel for a position of the pointer, along one side of the screen. The page
// gets whole positions, fewer than the pixels when the desktop is scaled: they are spread
// so that the first and the last pixel can both be reached.
export const pixelAt = (position, positions, pixels) =>
  (positions > 1 ? Math.round(position * (pixels - 1) / (positions - 1)) : 0);

// How many whole positions the pointer has along a side of the screen, with `scale`
// pixels in each. Not innerWidth: at 175 % on Windows it was one more than there are, and
// the last two pixels could not be reached.
export const positionsAlong = (pixels, scale) => Math.floor((pixels - 1) / scale) + 1;
