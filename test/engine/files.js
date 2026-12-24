// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reading the files that the exports write, for the tests.
import assert from 'node:assert/strict';
import { crc32 as nodeCrc32 } from 'node:zlib';

// Reads a ZIP through its central directory, checking each entry: name -> bytes.
export function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50, 'end of central directory');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map(), decoder = new TextDecoder('utf-8', { fatal: true });
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50, 'central entry');
    const crc = view.getUint32(at + 16, true), size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true), offset = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    assert.equal(view.getUint32(offset, true), 0x04034b50, `local entry of ${name}`);
    assert.equal(view.getUint16(offset + 8, true), 0, 'stored');
    const start = offset + 30 + view.getUint16(offset + 26, true);
    const data = bytes.subarray(start, start + size);
    assert.equal(nodeCrc32(data), crc, `CRC of ${name}`);
    files.set(name, data);
    at += 46 + nameLength;
  }
  return files;
}

// Fails unless the text is well-formed XML: tags closed in order, entities known.
export function assertWellFormed(text, name) {
  const body = text.replace(/^<\?xml[^?]*\?>\s*/, '');
  assert.ok(!/<\?|<!/.test(body), `${name}: no other declarations`);
  const stack = [], tags = [...body.matchAll(/<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)];
  assert.equal(tags.length, body.split('<').length - 1, `${name}: a tag that is not well-formed`);
  for (const [tag, closing, tagName, , selfClosing] of tags) {
    if (closing) assert.equal(stack.pop(), tagName, `${name}: ${tag}`);
    else if (!selfClosing) stack.push(tagName);
  }
  assert.deepEqual(stack, [], `${name}: unclosed tags`);
  const outside = body.replace(/<[^>]*>/g, '');
  assert.ok(!/[<>]/.test(outside), `${name}: stray < or >`);
  assert.ok(!/&(?!(amp|lt|gt|quot|apos);)/.test(outside), `${name}: bare &`);
}

export const texts = (files) => new Map([...files].map(([name, data]) => [name, new TextDecoder().decode(data)]));
