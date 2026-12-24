// SPDX-License-Identifier: GPL-3.0-or-later

// How many rows to look at, from the bottom of the screen: the gaps seen took up to two.
export const GAP_ROWS = 32;

// The portal of Plasma sometimes leaves the end of a screenshot unwritten: transparent
// pixels in the last rows, which would be picked as black. Each one takes the color of the
// pixel above. `data` is RGBA, and is changed in place. Returns whether there was any gap.
export function fillGaps(data, width) {
  let found = false;
  for (let i = width * 4; i < data.length; i += 4) {
    const above = i - width * 4;
    if (data[i + 3] !== 0 || data[above + 3] === 0) continue;
    data.copyWithin(i, above, above + 4);
    found = true;
  }
  return found;
}
