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
  assert.deepEqual(Object.keys(es), Object.keys(en));
  for (const text of [...Object.values(en), ...Object.values(es)]) assert.ok(text.trim());
});

test('Every file and place that the website links to is there', () => {
  const folder = mkdtempSync(join(tmpdir(), 'coloryard-site-'));
  try {
    build(folder);
    for (const page of ['', 'es/']) {
      const html = readFileSync(join(folder, page, 'index.html'), 'utf8');
      const links = [...html.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((match) => match[1]);
      assert.ok(links.length > 20);
      for (const link of links) {
        if (link.startsWith('https://')) continue;
        if (link.startsWith('#')) assert.ok(html.includes(`id="${link.slice(1)}"`), link);
        else assert.ok(existsSync(join(folder, page, link.endsWith('/') ? link + 'index.html' : link)), page + link);
      }
    }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
