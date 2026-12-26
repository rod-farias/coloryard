// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes the website in dist/site/, in both languages, from site/ and the pictures that
// the READMEs use:
//   npm run site             and shows it at http://localhost:8000/
//   node tools/site.js       only writes it
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import en from '../site/texts/en.js';
import es from '../site/texts/es.js';

// The version to download. Change it after publishing one: before, its files do not exist.
const VERSION = '0.22.0';
const ADDRESS = 'https://coloryard.ffr.cl';
const REPOSITORY = 'https://github.com/rod-farias/coloryard';
const CURRENT = ' aria-current="page"';

const project = fileURLToPath(new URL('..', import.meta.url));

export function render(lang) {
  const spanish = lang === 'es';
  const values = {
    ...(spanish ? es : en), lang,
    version: VERSION, address: ADDRESS, repository: REPOSITORY,
    files: `${REPOSITORY}/releases/download/v${VERSION}/`,
    path: spanish ? 'es/' : '', root: spanish ? '../' : '',
    shots: `${spanish ? '../' : ''}images/${lang}/`,
    toEnglish: spanish ? '../' : './', toSpanish: spanish ? './' : 'es/',
    englishCurrent: spanish ? '' : CURRENT, spanishCurrent: spanish ? CURRENT : '',
  };
  const fill = (text) => text.replace(/{{(\w+)}}/g, (_, name) => {
    if (values[name] === undefined) throw new Error('No text for ' + name);
    return fill(values[name]);
  });
  return fill(readFileSync(join(project, 'site/page.html'), 'utf8'));
}

export function build(folder) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, 'es'), { recursive: true });
  const copy = (from, to) => cpSync(join(project, from), join(folder, to), { recursive: true });
  copy('docs/screenshots', 'images');
  copy('docs/languages', 'images');
  copy('src/frontend/logo.svg', 'images/logo.svg');
  for (const name of ['logo-on-light.svg', 'logo-on-dark.svg', 'favicon.ico', 'apple-touch-icon.png', 'social.png']) copy('brand/' + name, 'images/' + name);
  for (const name of ['style.css', 'system.js']) copy('site/' + name, name);
  writeFileSync(join(folder, 'index.html'), render('en'));
  writeFileSync(join(folder, 'es/index.html'), render('es'));
  writeFileSync(join(folder, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ADDRESS}/sitemap.xml\n`);
  writeFileSync(join(folder, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${ADDRESS}/</loc></url><url><loc>${ADDRESS}/es/</loc></url></urlset>
`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = join(project, 'dist/site');
  build(folder);
  console.log('Written in dist/site/');
  if (process.argv.includes('--serve')) {
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml' };
    createServer((request, response) => {
      const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
      try {
        const content = readFileSync(join(folder, path));
        response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(content);
      } catch { response.writeHead(404).end('Not found'); }
    }).listen(8000, '127.0.0.1', () => console.log('Open http://localhost:8000/ (Ctrl+C ends it)'));
  }
}
