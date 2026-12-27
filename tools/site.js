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

// Where each page is, in English and Spanish.
const PAGES = {
  home: { en: '', es: 'es/' },
  guide: { en: 'guide/', es: 'es/guia/' },
};

function screen({ name, shot, crop, alt, text }, folder) {
  const file = readFileSync(join(project, 'docs/screenshots', folder, shot + '.png'));
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20); // where a PNG has its size
  const [x, y, w, h] = crop ?? [0, 0, width, height];
  return `<li>
  <div><h3>${name}</h3><p>${text}</p></div>
  <a href="{{shots}}${shot}.png" class="crop shot" style="--x:${x};--y:${y};--w:${w};--h:${h};--full:${width}"><img src="{{shots}}${shot}.png" alt="${alt}" width="${width}" height="${height}" loading="lazy"></a>
</li>`;
}

export function render(page, lang) {
  const spanish = lang === 'es', texts = spanish ? es : en, places = PAGES[page];
  const root = '../'.repeat(places[lang].split('/').length - 1);
  const to = (place) => root + place || './';
  const read = (name) => readFileSync(join(project, 'site', name), 'utf8');
  const values = {
    ...texts, lang, root,
    ...(page === 'guide' && { title: texts.guideTitle, description: texts.guideDescription }),
    content: read(page + '.html'),
    index: texts.guide.map(({ id, name }) => `<li><a href="#${id}">${name}</a></li>`).join('\n'),
    sections: texts.guide.map(({ id, name, screens }) => `<section class="wide guide" id="${id}">
<h2>${name}</h2>
<ul class="steps">${screens.map((each) => screen(each, lang)).join('\n')}</ul>
</section>`).join('\n'),
    version: VERSION, address: ADDRESS, repository: REPOSITORY,
    files: `${REPOSITORY}/releases/download/v${VERSION}/`,
    path: places[lang], pathEnglish: places.en, pathSpanish: places.es,
    shots: `${root}images/${lang}/`,
    toHome: to(PAGES.home[lang]), toGuide: to(PAGES.guide[lang]), toEnglish: to(places.en), toSpanish: to(places.es),
    englishCurrent: spanish ? '' : CURRENT, spanishCurrent: spanish ? CURRENT : '', guideCurrent: page === 'guide' ? CURRENT : '',
  };
  const fill = (text) => text.replace(/{{(\w+)}}/g, (_, name) => {
    if (values[name] === undefined) throw new Error('No text for ' + name);
    return fill(values[name]);
  });
  return fill(read('page.html'));
}

export function build(folder) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const copy = (from, to) => cpSync(join(project, from), join(folder, to), { recursive: true });
  copy('docs/screenshots', 'images');
  copy('docs/languages', 'images');
  copy('src/frontend/logo.svg', 'images/logo.svg');
  for (const name of ['logo-on-light.svg', 'logo-on-dark.svg', 'favicon.ico', 'apple-touch-icon.png', 'social.png']) copy('brand/' + name, 'images/' + name);
  // The last one shows Google Search Console whose website it is. It has to stay.
  for (const name of ['style.css', 'system.js', 'google6aef30450e810774.html']) copy('site/' + name, name);
  const places = [];
  for (const [page, byLanguage] of Object.entries(PAGES)) for (const [lang, place] of Object.entries(byLanguage)) {
    mkdirSync(join(folder, place), { recursive: true });
    writeFileSync(join(folder, place, 'index.html'), render(page, lang));
    places.push(place);
  }
  writeFileSync(join(folder, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ADDRESS}/sitemap.xml\n`);
  writeFileSync(join(folder, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${places.map((place) => `<url><loc>${ADDRESS}/${place}</loc></url>`).join('')}</urlset>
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
