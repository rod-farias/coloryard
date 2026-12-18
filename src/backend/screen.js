// SPDX-License-Identifier: GPL-3.0-or-later
//
// Positions are in the units of the desktop, and images in pixels.

// The part of a screenshot that belongs to `screen`, in pixels. Linux captures all
// the monitors in one image, and Windows only the one asked for.
export function screenRegion(image, screen) {
  const width = Math.round(screen.width * screen.scale), height = Math.round(screen.height * screen.scale);
  if (image.width <= width && image.height <= height) return { x: 0, y: 0, width: image.width, height: image.height };
  return { x: Math.round(screen.x * screen.scale), y: Math.round(screen.y * screen.scale), width, height };
}

// Pixel of the region under the pointer.
export function pixelInRegion(pointer, screen, region) {
  const along = (position, start, length) => Math.min(length - 1, Math.max(0, Math.floor((position - start) * screen.scale)));
  return { x: along(pointer.x, screen.x, region.width), y: along(pointer.y, screen.y, region.height) };
}
