// SPDX-License-Identifier: GPL-3.0-or-later
import { createAdjustPanel } from './adjust-panel.js';
import { adjustSystem, isAdjusted, UNADJUSTED } from './engine/adjust.js';
import { fitToGamut, formatHex, oklchToRgb, parseColor, parseHex, rgbToOklch } from './engine/color.js';
import { cssVariables, exportCss } from './engine/css.js';
import { buildProposals } from './engine/proposals.js';
import { randomColor } from './engine/random.js';
import { createHistory } from './history.js';
import { drawEyedropper } from './icons.js';
import { getLanguage, getLocale, saveLanguage } from './language.js';
import en from './locales/en.js';
import { application, slide, summary, website } from './mockups.js';

const SHOWN_ROLES = Object.keys(en.roles);
const NOTICE_MS = 2500;
const $ = (id) => document.getElementById(id);

let t = en;
let color = parseHex(localStorage.getItem('color') ?? '') ?? parseHex('#1f4e9e');
let proposals = []; // those of the engine, each with the `history` of its adjustments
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

const systemOf = (proposal) => adjustSystem(proposal, proposal.history.now);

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
  $('proposals').replaceChildren(...proposals.map((proposal, index) => {
    const { name, about } = t.proposals[proposal.id];
    const button = element('button', { type: 'button', className: 'choose', textContent: name, onclick: () => choose(index) });
    if (isAdjusted(proposal.history.now)) button.append(element('span', { className: 'tag', textContent: t.ui.adjusted }));
    return element('li', { className: 'proposal' },
      button,
      element('p', { textContent: about }),
      mockup(summary(t.sample), systemOf(proposal)));
  }));
}

function colorItem(name, rgb) {
  const hex = formatHex(rgb), swatch = element('i');
  swatch.style.background = hex;
  return element('li', {}, element('button', { type: 'button', className: 'color', onclick: () => copy(hex) },
    swatch, element('span', { textContent: name }), element('code', { textContent: hex })));
}

let shown = null; // system in the detail view
function drawDetail(options) {
  const { id } = proposals[chosen];
  $('detail-name').textContent = t.proposals[id].name;
  $('detail-about').textContent = t.proposals[id].about;
  drawSystem(options);
}

function drawSystem(options) {
  const system = shown = systemOf(proposals[chosen]);
  panel.draw(system, t, options);
  $('views').replaceChildren(...Object.entries({ website, application, slide }).map(([view, draw]) =>
    element('figure', {}, element('figcaption', { textContent: t.ui[view] }), mockup(draw(t.sample), system))));
  $('colors').replaceChildren(...SHOWN_ROLES.map((role) => colorItem(t.roles[role], system.roles[role])));
  $('charts').replaceChildren(...system.charts.map((rgb, i) => colorItem(String(i + 1), rgb)));
}

function draw(options) {
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = t.ui[node.dataset.text];
  for (const node of document.querySelectorAll('[data-label]')) node.ariaLabel = t.ui[node.dataset.label];
  $('eyedropper').title = t.ui.eyedropper;
  drawProposals();
  if (chosen !== null) drawDetail(options);
  $('start').hidden = chosen !== null;
  $('detail').hidden = chosen === null;
}

// --- Choosing

let returnTo = { scroll: 0, index: 0 };
function choose(index) {
  returnTo = { scroll: scrollY, index };
  chosen = index;
  draw({ fresh: true });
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
  proposals = buildProposals([rgb]).map((proposal) => ({ ...proposal, history: createHistory(UNADJUSTED) }));
  drawProposals();
}

function applyLanguage() {
  t = getLocale();
  document.documentElement.lang = $('language').value = getLanguage();
  if ($('invalid').textContent) showInvalid(true);
  draw();
}

// --- Eyedropper

async function pickFromScreen(use) {
  try {
    const hex = await tiny.api.call('pickColor');
    if (hex) use(parseHex(hex));
  } catch (error) {
    console.error(error);
    notify(t.ui.eyedropperFailed);
  }
}

// Get it ready as soon as someone reaches one of its buttons.
for (const type of ['pointerover', 'focusin']) addEventListener(type, (event) => {
  if (event.target.closest?.('.eyedropper')) tiny.api.call('prepareEyedropper');
});

async function offerEyedropper() {
  if (!globalThis.tiny) return; // the page opened in a browser
  await tiny.capabilities.ready;
  document.body.classList.toggle('can-pick', tiny.capabilities.can('app.captureScreen') && tiny.capabilities.can('app.mousePosition'));
}

// --- Events

// While the pointer drags, compute at most once per frame.
function oncePerFrame(action) {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; action(); });
  };
}
$('picker').addEventListener('input', oncePerFrame(() => setColor(parseHex($('picker').value))));
const panel = createAdjustPanel(() => proposals[chosen].history, oncePerFrame(() => { if (chosen !== null) drawSystem(); }), pickFromScreen);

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

drawEyedropper($('eyedropper'));
$('eyedropper').addEventListener('click', () => pickFromScreen(setColor));
$('surprise').addEventListener('click', () => setColor(randomColor()));
$('back').addEventListener('click', goBack);
$('copy-css').addEventListener('click', () => copy(exportCss(shown), t.ui.allColors));
$('language').addEventListener('change', () => {
  saveLanguage($('language').value);
  applyLanguage();
});
addEventListener('keydown', (event) => {
  if (chosen === null) return;
  if (event.key === 'Escape') return goBack();
  // Text fields have their own undo.
  if (!(event.ctrlKey || event.metaKey) || event.target.type === 'text') return;
  const key = event.key.toLowerCase();
  if (key === 'z' || key === 'y') {
    event.preventDefault();
    if (key === 'y' || event.shiftKey) panel.redo(); else panel.undo();
  }
});

setColor(color);
applyLanguage();
offerEyedropper();
