// SPDX-License-Identifier: GPL-3.0-or-later
//
// Minimal D-Bus client over a Unix socket: just enough to call a desktop portal.
// Covers the types the Screenshot portal uses, little-endian only.
const enc = new TextEncoder(), dec = new TextDecoder();
const ALIGN = { y: 1, g: 1, v: 1, b: 4, u: 4, i: 4, s: 4, o: 4, a: 4, n: 2, q: 2, x: 8, t: 8, d: 8, '(': 8, '{': 8 };

class Writer {
  bytes = [];
  align(n) { while (this.bytes.length % n) this.bytes.push(0); }
  u32(v) { this.align(4); for (let i = 0; i < 4; i++) this.bytes.push((v >>> (8 * i)) & 255); }
  string(s) { const b = enc.encode(s); this.u32(b.length); this.bytes.push(...b, 0); }
  signature(s) { const b = enc.encode(s); this.bytes.push(b.length, ...b, 0); }
  variant(type, value) {
    this.signature(type);
    if (type === 'b') this.u32(value ? 1 : 0);
    else if (type === 'u') this.u32(value);
    else if (type === 'g') this.signature(value);
    else this.string(value); // s, o
  }
  // Array of 8-aligned items; its length excludes the padding before the first one.
  array(items, write) {
    this.u32(0);
    const at = this.bytes.length - 4;
    this.align(8);
    const start = this.bytes.length;
    for (const item of items) { this.align(8); write(item); }
    const n = this.bytes.length - start;
    for (let i = 0; i < 4; i++) this.bytes[at + i] = (n >>> (8 * i)) & 255;
  }
}

class Reader {
  constructor(bytes) { this.bytes = bytes; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length); this.at = 0; }
  align(n) { this.at = Math.ceil(this.at / n) * n; }
  take(n) { const b = this.bytes.subarray(this.at, this.at + n); this.at += n; return b; }
  // Reads one complete type starting at sig[i]; returns [value, next index].
  read(sig, i = 0) {
    const t = sig[i];
    if (!(t in ALIGN)) throw new Error('unsupported D-Bus type ' + t);
    this.align(ALIGN[t]);
    const num = (method, size) => { const v = this.view[method](this.at, true); this.at += size; return [v, i + 1]; };
    switch (t) {
      case 'y': return num('getUint8', 1);
      case 'n': return num('getInt16', 2);
      case 'q': return num('getUint16', 2);
      case 'i': return num('getInt32', 4);
      case 'u': return num('getUint32', 4);
      case 'b': { const [v] = num('getUint32', 4); return [!!v, i + 1]; }
      case 'd': return num('getFloat64', 8);
      case 'x': return num('getBigInt64', 8);
      case 't': return num('getBigUint64', 8);
      case 's': case 'o': { const [n] = num('getUint32', 4); const s = dec.decode(this.take(n)); this.at++; return [s, i + 1]; }
      case 'g': { const [n] = num('getUint8', 1); const s = dec.decode(this.take(n)); this.at++; return [s, i + 1]; }
      case 'v': { const [inner] = this.read('g'); return [this.read(inner)[0], i + 1]; }
      case 'a': {
        const [n] = num('getUint32', 4);
        this.align(ALIGN[sig[i + 1]]);
        const end = this.at + n, items = [];
        while (this.at < end) items.push(this.read(sig, i + 1)[0]);
        const next = Reader.skip(sig, i + 1);
        return [sig[i + 1] === '{' ? Object.fromEntries(items) : items, next];
      }
      default: { // struct or dict entry
        const out = []; let j = i + 1;
        while (sig[j] !== ')' && sig[j] !== '}') { const [v, k] = this.read(sig, j); out.push(v); j = k; }
        return [out, j + 1];
      }
    }
  }
  static skip(sig, i) {
    if (sig[i] === 'a') return Reader.skip(sig, i + 1);
    if (sig[i] !== '(' && sig[i] !== '{') return i + 1;
    let depth = 0;
    do { if ('({'.includes(sig[i])) depth++; if (')}'.includes(sig[i])) depth--; i++; } while (depth);
    return i;
  }
  all(sig) { const out = []; let i = 0; while (i < sig.length) { const [v, n] = this.read(sig, i); out.push(v); i = n; } return out; }
}

export class Bus {
  #serial = 0; #pending = new Map(); #listeners = new Set(); #buffer = new Uint8Array(0);

  static async session() {
    const address = tjs.env.DBUS_SESSION_BUS_ADDRESS || `unix:path=${tjs.env.XDG_RUNTIME_DIR}/bus`;
    const path = /unix:(?:[^;]*,)?path=([^,;]+)/.exec(address)?.[1];
    if (!path) throw new Error('unsupported bus address: ' + address);
    const bus = new Bus();
    await bus.#open(decodeURIComponent(path));
    return bus;
  }

  async #open(path) {
    this.socket = await tjs.connect('pipe', path);
    const { readable, writable } = await this.socket.opened;
    this.reader = readable.getReader();
    this.writer = writable.getWriter();
    const uid = [...String(tjs.system.userInfo.userId ?? tjs.system.userInfo.uid)].map((c) => c.charCodeAt(0).toString(16)).join('');
    await this.writer.write(enc.encode(`\0AUTH EXTERNAL ${uid}\r\n`));
    let line = '';
    while (!line.endsWith('\r\n')) {
      const { value, done } = await this.reader.read();
      if (done) throw new Error('bus closed during authentication');
      line += dec.decode(value);
    }
    if (!line.startsWith('OK')) throw new Error('bus refused authentication: ' + line.trim());
    await this.writer.write(enc.encode('BEGIN\r\n'));
    this.#receive().catch((e) => { for (const p of this.#pending.values()) p.reject(e); this.#pending.clear(); });
    this.name = (await this.call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'Hello'))[0];
  }

  async #receive() {
    for (;;) {
      const { value, done } = await this.reader.read();
      if (done) throw new Error('bus connection closed');
      const joined = new Uint8Array(this.#buffer.length + value.length);
      joined.set(this.#buffer); joined.set(value, this.#buffer.length);
      this.#buffer = joined;
      for (;;) {
        const b = this.#buffer;
        if (b.length < 16) break;
        if (b[0] !== 0x6c) throw new Error('big-endian D-Bus messages are not supported');
        const view = new DataView(b.buffer, b.byteOffset);
        const body = view.getUint32(4, true), head = Math.ceil((16 + view.getUint32(12, true)) / 8) * 8;
        if (b.length < head + body) break;
        this.#buffer = b.slice(head + body);
        this.#dispatch(b.slice(0, head), b.slice(head, head + body));
      }
    }
  }

  #dispatch(head, body) {
    const reader = new Reader(head); reader.at = 12;
    const fields = Object.fromEntries(reader.read('a(yv)')[0]);
    const args = fields[8] ? new Reader(body).all(fields[8]) : [];
    const type = head[1];
    if (type === 2 || type === 3) {
      const p = this.#pending.get(fields[5]);
      this.#pending.delete(fields[5]);
      if (type === 2) p?.resolve(args); else p?.reject(new Error(`${fields[4]}: ${args[0] ?? ''}`));
    } else if (type === 4) {
      for (const l of this.#listeners) l({ path: fields[1], iface: fields[2], member: fields[3], args });
    }
  }

  async call(destination, path, iface, member, signature = '', write = () => {}) {
    const body = new Writer(); write(body);
    const serial = ++this.#serial, w = new Writer();
    w.bytes.push(0x6c, 1, 0, 1); w.u32(body.bytes.length); w.u32(serial);
    const fields = [[1, 'o', path], [2, 's', iface], [3, 's', member], [6, 's', destination]];
    if (signature) fields.push([8, 'g', signature]);
    w.array(fields, ([code, type, value]) => { w.bytes.push(code); w.variant(type, value); });
    w.align(8);
    const reply = new Promise((resolve, reject) => this.#pending.set(serial, { resolve, reject }));
    await this.writer.write(new Uint8Array([...w.bytes, ...body.bytes]));
    return reply;
  }

  onSignal(listener) { this.#listeners.add(listener); return () => this.#listeners.delete(listener); }
  close() { this.socket.close(); }
}
