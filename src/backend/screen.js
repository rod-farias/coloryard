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

// The same on Wayland, where the portal captures the whole desktop and the scale that the
// system tells is rounded up: the true one comes from the size of the image.
export function portalRegion(image, screens, screen) {
  const edge = (side, length, pick) => pick(...screens.map((each) => each[side] + (length ? each[length] : 0)));
  const left = edge('x', null, Math.min), top = edge('y', null, Math.min);
  const scale = image.width / (edge('x', 'width', Math.max) - left);
  const x = Math.round((screen.x - left) * scale), y = Math.round((screen.y - top) * scale);
  return {
    x, y,
    width: Math.min(image.width - x, Math.round(screen.width * scale)),
    height: Math.min(image.height - y, Math.round(screen.height * scale)),
  };
}

// Width and height of a PNG, from its first 24 bytes.
export function pngSize(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

// Pixel of the region under the pointer.
export function pixelInRegion(pointer, screen, region) {
  const along = (position, start, length) => Math.min(length - 1, Math.max(0, Math.floor((position - start) * screen.scale)));
  return { x: along(pointer.x, screen.x, region.width), y: along(pointer.y, screen.y, region.height) };
}
