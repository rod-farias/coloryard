// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import en from '../../site/texts/en.js';
import es from '../../site/texts/es.js';
import { build } from '../../tools/site.js';

test('The website has the same texts in English and Spanish', () => {
  const compare = (one, other, path) => {
    assert.equal(typeof one, typeof other, path);
    if (typeof one === 'string') return assert.ok(one.trim() && other.trim(), path);
    if (typeof one === 'number') return assert.equal(one, other, path);
    assert.deepEqual(Object.keys(one), Object.keys(other), path);
    for (const key of Object.keys(one)) compare(one[key], other[key], path + '/' + key);
  };
  compare(en, es, '');
  assert.deepEqual(es.guide.flatMap(({ screens }) => screens.map(({ shot }) => shot)), en.guide.flatMap(({ screens }) => screens.map(({ shot }) => shot)));
});

test('Every file and place that the website links to is there', () => {
  const folder = mkdtempSync(join(tmpdir(), 'coloryard-site-'));
  try {
    build(folder);
    for (const page of ['', 'es/', 'guide/', 'es/guia/']) {
      const html = readFileSync(join(folder, page, 'index.html'), 'utf8');
      const links = [...html.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((match) => match[1]);
      assert.ok(links.length > 20);
      for (const link of links) {
        if (link.startsWith('https://')) continue;
        if (link.startsWith('#')) assert.ok(html.includes(`id="${link.slice(1)}"`), link);
        else {
          const [place, id] = link.split('#');
          const file = join(folder, page, place.endsWith('/') ? place + 'index.html' : place);
          assert.ok(existsSync(file), page + link);
          if (id) assert.ok(readFileSync(file, 'utf8').includes(`id="${id}"`), page + link);
        }
      }
    }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
