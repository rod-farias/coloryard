// SPDX-License-Identifier: GPL-3.0-or-later
//
// XML as a tree of { name, attrs, children, text }, with names without their prefix.
// Without DOMParser, which Node does not have for the tests.

export const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [name, a ?? b]));

export function parse(xml) {
  const root = { name: '', attrs: {}, children: [], text: '' }, stack = [root];
  for (const [, close, name, rest, text] of (xml ?? '').matchAll(/<(\/?)([A-Za-z_][\w:.-]*)([^>]*)>|([^<]+)/g)) {
    const top = stack.at(-1);
    if (text !== undefined) { top.text += text; continue; }
    const local = name.slice(name.indexOf(':') + 1);
    if (close) {
      const at = stack.findLastIndex((node) => node.name === local);
      if (at > 0) stack.length = at;
      continue;
    }
    const attrs = Object.fromEntries(Object.entries(attributes(rest)).map(([key, value]) => [key.slice(key.indexOf(':') + 1), value]));
    const node = { name: local, attrs, children: [], text: '' };
    // The fallback repeats, for old programs, what the choice before it draws.
    if (local !== 'Fallback') top.children.push(node);
    if (!rest.endsWith('/')) stack.push(node);
  }
  return root;
}
export const child = (node, ...path) => path.reduce((at, name) => at?.children.find((other) => other.name === name), node);
export function* all(node, names, skip = []) {
  for (const other of node?.children ?? []) {
    if (skip.includes(other.name)) continue;
    if (names.includes(other.name)) yield other;
    yield* all(other, names, skip);
  }
}
export const hexOf = (value) => (/^[0-9a-f]{6}$/i.test(value ?? '') ? '#' + value.toLowerCase() : null);
export const isOn = (value) => value === '1' || value === 'true' || value === 'on';
