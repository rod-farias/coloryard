// SPDX-License-Identifier: GPL-3.0-or-later
import { fitToGamut, formatHex, oklchToRgb, parseColor, parseHex, rgbToOklch } from './engine/color.js';
import { cssVariables, exportCss } from './engine/css.js';
import { buildProposals } from './engine/proposals.js';
import { randomColor } from './engine/random.js';
import en from './locales/en.js';
import es from './locales/es.js';
import { application, slide, summary, website } from './mockups.js';

const LOCALES = { en, es };
const SHOWN_ROLES = Object.keys(en.roles);
const NOTICE_MS = 2500;
const $ = (id) => document.getElementById(id);

let t = en;
let color = parseHex(localStorage.getItem('color') ?? '') ?? parseHex('#1f4e9e');
let proposals = [];
let chosen = null; // index in proposals, or null while comparing them

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function mockup(html, system) {
  const box = element('div', { innerHTML: html, inert: true });
  for (const [name, rgb] of cssVariables(system)) box.style.setProperty(name, formatHex(rgb));
  return box;
}

// --- Copying

let noticeTimer;
function notify(text) {
  $('notice').textContent = text;
  $('notice').classList.add('shown');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('notice').classList.remove('shown'), NOTICE_MS);
}

async function copy(text, what = text) {
  try {
    if (globalThis.tiny) await tiny.clipboard.write({ text });
    else await navigator.clipboard.writeText(text); // the page opened in a browser
    notify(t.ui.copied.replace('{what}', what));
  } catch (error) {
    console.error(error);
    notify(t.ui.copyFailed);
  }
}

// --- Drawing

function drawProposals() {
  $('proposals').replaceChildren(...proposals.map(({ id, system }, index) => {
    const { name, about } = t.proposals[id];
    return element('li', { className: 'proposal' },
      element('button', { type: 'button', className: 'choose', textContent: name, onclick: () => choose(index) }),
      element('p', { textContent: about }),
      mockup(summary(t.sample), system));
  }));
}

function colorItem(name, rgb) {
  const hex = formatHex(rgb), swatch = element('i');
  swatch.style.background = hex;
  return element('li', {}, element('button', { type: 'button', className: 'color', onclick: () => copy(hex) },
    swatch, element('span', { textContent: name }), element('code', { textContent: hex })));
}

function drawDetail() {
  const { id, system } = proposals[chosen];
  $('detail-name').textContent = t.proposals[id].name;
  $('detail-about').textContent = t.proposals[id].about;
  $('views').replaceChildren(...Object.entries({ website, application, slide }).map(([view, draw]) =>
    element('figure', {}, element('figcaption', { textContent: t.ui[view] }), mockup(draw(t.sample), system))));
  $('colors').replaceChildren(...SHOWN_ROLES.map((role) => colorItem(t.roles[role], system.roles[role])));
  $('charts').replaceChildren(...system.charts.map((rgb, i) => colorItem(String(i + 1), rgb)));
}

function draw() {
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = t.ui[node.dataset.text];
  for (const node of document.querySelectorAll('[data-label]')) node.ariaLabel = t.ui[node.dataset.label];
  drawProposals();
  if (chosen !== null) drawDetail();
  $('start').hidden = chosen !== null;
  $('detail').hidden = chosen === null;
}

// --- Choosing

let returnTo = { scroll: 0, index: 0 };
function choose(index) {
  returnTo = { scroll: scrollY, index };
  chosen = index;
  draw();
  scrollTo(0, 0);
  $('detail-name').focus();
}

function goBack() {
  chosen = null;
  draw();
  $('proposals').querySelectorAll('.choose')[returnTo.index]?.focus({ preventScroll: true });
  scrollTo(0, returnTo.scroll);
}

function showInvalid(invalid) {
  $('code').ariaInvalid = String(invalid);
  $('invalid').textContent = invalid ? t.ui.invalid : '';
}

// `typing` leaves the text field as the person wrote it.
function setColor(rgb, { typing = false } = {}) {
  color = rgb;
  const hex = formatHex(rgb);
  localStorage.setItem('color', hex);
  $('picker').value = hex;
  if (!typing) $('code').value = hex;
  showInvalid(false);
  proposals = buildProposals([rgb]);
  drawProposals();
}

function setLanguage(code) {
  t = LOCALES[code] ?? en;
  document.documentElement.lang = LOCALES[code] ? code : 'en';
  $('language').value = document.documentElement.lang;
  if ($('invalid').textContent) showInvalid(true);
  draw();
}

// --- Events

// While the pointer drags inside the color picker, compute at most once per frame.
let waiting = false;
$('picker').addEventListener('input', () => {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(() => { waiting = false; setColor(parseHex($('picker').value)); });
});

// While typing, accept what is already a color and stay quiet about the rest.
$('code').addEventListener('input', () => {
  const rgb = parseColor($('code').value);
  if (rgb) setColor(oklchToRgb(fitToGamut(rgbToOklch(rgb))), { typing: true });
  else showInvalid(false);
});
const finishTyping = () => {
  if (parseColor($('code').value)) $('code').value = formatHex(color); else showInvalid(true);
};
$('code').addEventListener('change', finishTyping);
$('color-form').addEventListener('submit', (event) => { event.preventDefault(); finishTyping(); });

$('surprise').addEventListener('click', () => setColor(randomColor()));
$('back').addEventListener('click', goBack);
$('copy-css').addEventListener('click', () => copy(exportCss(proposals[chosen].system), t.ui.allColors));
$('language').addEventListener('change', () => {
  localStorage.setItem('language', $('language').value);
  setLanguage($('language').value);
});
addEventListener('keydown', (event) => { if (event.key === 'Escape' && chosen !== null) goBack(); });

setColor(color);
setLanguage(localStorage.getItem('language') ?? navigator.language.slice(0, 2));
