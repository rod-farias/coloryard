// SPDX-License-Identifier: GPL-3.0-or-later
//
// A minimal ZIP reader over a Blob or File. It reads only the index and the parts asked
// for, so a presentation full of pictures costs the same as an empty one.
export const MAX_PART = 8e6; // bytes of an unpacked part: a small file could hold a huge one
const MAX_INDEX = 16e6;

const read = async (blob, from, length) => new DataView(await blob.slice(from, from + length).arrayBuffer());

// With `cut`, a part that is too large gives its first MAX_PART bytes.
async function inflate(blob, cut) {
  const reader = blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const pieces = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(pieces);
    size += value.length;
    if (size > MAX_PART) reader.cancel().catch(() => {});
    if (size > MAX_PART && !cut) throw new Error('part too large');
    pieces.push(value);
    if (size > MAX_PART) return new Blob(pieces);
  }
}

// Resolves to { names, text(name) }; text() gives null for a part that is not there.
export async function openZip(blob) {
  // The end record is last, before a comment of up to 65535 bytes.
  const tailSize = Math.min(blob.size, 22 + 65535), tail = await read(blob, blob.size - tailSize, tailSize);
  let end = tailSize - 22;
  while (end >= 0 && !(tail.getUint32(end, true) === 0x06054b50 && end + 22 + tail.getUint16(end + 20, true) === tailSize)) end--;
  if (end < 0) throw new Error('not a ZIP file');
  const size = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true);
  if (start + size > blob.size || size > MAX_INDEX) throw new Error('damaged or unsupported ZIP file');
  const index = await read(blob, start, size), entries = new Map(), decoder = new TextDecoder();
  for (let at = 0; at + 46 <= size && index.getUint32(at, true) === 0x02014b50;) {
    const length = index.getUint16(at + 28, true);
    entries.set(decoder.decode(new Uint8Array(index.buffer, at + 46, length)), {
      flags: index.getUint16(at + 8, true), method: index.getUint16(at + 10, true),
      packed: index.getUint32(at + 20, true), offset: index.getUint32(at + 42, true),
    });
    at += 46 + length + index.getUint16(at + 30, true) + index.getUint16(at + 32, true);
  }
  return {
    names: [...entries.keys()],
    async text(name, cut = false) {
      const entry = entries.get(name);
      if (!entry) return null;
      if (entry.flags & 1) throw new Error('encrypted');
      // Its own header may have other lengths than the index.
      const header = await read(blob, entry.offset, 30);
      const from = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
      const data = blob.slice(from, from + entry.packed);
      if (entry.method !== 0 && entry.method !== 8) throw new Error('unknown compression ' + entry.method);
      if (entry.method === 0 && entry.packed > MAX_PART && !cut) throw new Error('part too large');
      return (entry.method === 0 ? data.slice(0, MAX_PART) : await inflate(data, cut)).text();
    },
  };
}
