// SPDX-License-Identifier: GPL-3.0-or-later
import { drawAbout, startAbout } from './about.js';
import { createAdjustPanel } from './adjust-panel.js';
import { createColorPopover } from './color-popover.js';
import { createColorTool } from './color-tool.js';
import { $, button, createTabs, element, mockup, oncePerFrame, openDialog, showTabs } from './dom.js';
import { isAdjusted, UNADJUSTED } from './engine/adjust.js';
import { formatHex, parseHex } from './engine/color.js';
import { exportCss, exportTailwind, exportTokens } from './engine/css.js';
import { suggestionOf } from './engine/gallery.js';
import { colorName, uniqueName } from './engine/names.js';
import { formatPalette, MAX_COLORS, parsePalette } from './engine/palette.js';
import { readPaletteFile } from './engine/palette-file.js';
import { exportGradientPptx, exportPptx } from './engine/pptx.js';
import { exportOxt } from './engine/libreoffice.js';
import { exportSvg } from './engine/sheet.js';
import { exportAse, exportGpl, namedColors } from './engine/swatches.js';
import { buildProposals } from './engine/proposals.js';
import { randomColor } from './engine/random.js';
import { chooseParts } from './engine/system.js';
import { SourceError } from './engine/found.js';
import { readOffice } from './engine/office/office.js';
import { moreColors, readStylesheet, readStylesheetFile } from './engine/stylesheet.js';
import { saveFile } from './files.js';
import { createHistory } from './history.js';
import { drawEyedropper, drawGear } from './icons.js';
import { createFileInput, kindOf } from './file-input.js';
import { createGalleryPanel } from './gallery-panel.js';
import { createImagePanel } from './image-panel.js';
import { createSourcePanel } from './source-panel.js';
import { readImage } from './image-reader.js';
import { getLanguage, getLocale, saveLanguage } from './language.js';
import { applyTheme, getTheme } from './theme.js';
import { computeResult, createPalette, darkOf, formatLibrary, parseLibrary } from './library.js';
import en from './locales/en.js';
import { application, slide, summary, website } from './mockups.js';
import { hideNotice, notify } from './notice.js';
import { createPaletteInput } from './palette-input.js';
import { readLibrary, setLibraryAside, writeLibrary } from './storage.js';
import { fitWindow } from './window-size.js';

const SHOWN_ROLES = Object.keys(en.roles);

// The top bar stays in view: what else sticks, or scrolls into view, goes below it.
const header = document.querySelector('header');
new ResizeObserver(() => document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`)).observe(header);

// The six proposals go in even rows: 6, 3, 2 or 1 in each, the most that fit at 340px
// with gaps of 18px. Not with @container: above 96 DPI, WebKitGTK compares it with the
// width of the page before its enlargement, and three columns would not fit.
new ResizeObserver(([{ contentRect }]) => {
  const columns = [6, 3, 2].find((n) => contentRect.width >= n * 340 + (n - 1) * 18) ?? 1;
  $('proposals').style.setProperty('--columns', columns);
}).observe($('choose'));

let t = en;
// The colors to begin with come from colors chosen one by one, from an image, from a file or
// from the gallery, four ways with colors of their own: going from one to another loses nothing.
let mode = 'colors'; // or 'image', 'file' or 'gallery'
const starts = { colors: parsePalette(localStorage.getItem('palette') ?? '#1f4e9e'), image: [], file: [], gallery: [] };
let start = starts.colors; // those of the way shown
let proposals = [];
let library = []; // saved palettes; see library.js
let view = 'start'; // or 'color', 'library' or 'detail'
// What the detail view shows: { base, start, history, result, palette, automatic, unnamed, picture }.
// `palette` is its entry in the library, or null for a proposal that is not saved.
// `automatic` means that it was saved just because of the adjustments. `unnamed`, that it
// was created by a drag still under way, so its name is not final. `picture` is the
// image inside the mockups, or null; the library does not keep it.
let open = null;
let isDark = false; // the version that the detail view shows, for as long as the app is open

const fill = (key, what) => t.ui[key].replace('{what}', what);

// --- Library

const loading = loadLibrary();
async function loadLibrary() {
  const { palettes, complete } = parseLibrary(await readLibrary());
  library = palettes;
  if (complete) return;
  const name = await setLibraryAside();
  await writeLibrary(formatLibrary(library)); // or the next start would set it aside again
  notify(fill('setAside', name), { long: true });
}

async function saveLibrary() {
  try {
    await loading; // if it failed, saving would erase what could not be read
    await writeLibrary(formatLibrary(library));
  } catch (error) {
    console.error(error);
    notify(t.ui.saveFailed, { long: true });
  }
}

const names = () => library.map(({ name }) => name);

// What to call the palette of `item`: as the suggestion it comes from or, without one, as
// its main color.
const plainName = ({ start, result }) => t.gallery.names[suggestionOf(start)] ?? t.colorNames[colorName(result.roles.primary)];
const newName = (item) => uniqueName(plainName(item),
  library.filter((palette) => palette !== item.palette).map(({ name }) => name));

function addToLibrary(item, { automatic }) {
  const name = newName(item);
  item.palette = createPalette({ name, start: item.start, base: item.base, adjustments: item.history.now, result: item.result });
  item.automatic = automatic;
  library.push(item.palette);
  item.unnamed = automatic && item.history.grouping;
  saveLibrary();
  if (!item.unnamed) notify(fill(automatic ? 'created' : 'saved', name), { long: automatic });
}

function removeFromLibrary(palette) {
  library = library.filter((other) => other !== palette);
  saveLibrary();
}

// Adjusting a proposal does not change it: it creates a palette. Undoing everything
// takes that palette away, unless the person has shown interest in it.
function applyAdjustments(item) {
  const adjustments = item.history.now;
  item.result = computeResult(item.base, adjustments);
  if (item.palette && item.automatic && !isAdjusted(adjustments)) {
    removeFromLibrary(item.palette);
    item.palette = null;
    hideNotice(); // it may still announce that palette
  } else if (item.palette) {
    Object.assign(item.palette, { adjustments, result: item.result, modified: Date.now() });
    // While the drag that created it goes on, the name follows the color.
    if (item.unnamed) {
      item.palette.name = newName(item);
      item.unnamed = item.history.grouping;
      if (!item.unnamed) notify(fill('created', item.palette.name), { long: true });
    }
    saveLibrary();
  } else if (isAdjusted(adjustments)) addToLibrary(item, { automatic: true });
}

function renamePalette() {
  const name = $('palette-name').value.trim();
  if (name && name !== open.palette.name) {
    open.palette.name = name;
    open.automatic = false;
    saveLibrary();
  }
  $('palette-name').value = open.palette.name;
}

function duplicatePalette(palette) {
  library.push(createPalette({ ...palette, name: uniqueName(palette.name, names()) }));
  saveLibrary();
  draw();
}

function deletePalette(palette) {
  removeFromLibrary(palette);
  draw();
  const run = () => {
    library.push(palette);
    saveLibrary();
    if (view === 'library') draw(); else drawLibraryCount();
  };
  notify(fill('removed', palette.name), { action: { text: t.ui.undo, run } });
}

// --- Copying

async function copy(text, what = text) {
  try {
    if (globalThis.tiny) await tiny.clipboard.write({ text });
    else await navigator.clipboard.writeText(text); // the page opened in a browser
    notify(fill('copied', what));
  } catch (error) {
    console.error(error);
    notify(t.ui.copyFailed);
  }
}

// --- Exporting

// The version on show, which goes in the formats that hold only one.
const seenColors = () => (isDark ? darkOf(open.result) : open.result);
const seenName = () => (isDark ? `${openName()} · ${t.ui.themeDark}` : openName());

// The name of the palette or, for a proposal not saved, its suggestion or color, and its kind.
function openName() {
  const { palette, base } = open;
  return palette?.name ?? `${plainName(open)} · ${t.proposals[base.id]?.name ?? base.id}`;
}

// For spelling in PowerPoint: the region of the system, if it speaks this language.
function spelling() {
  const code = getLanguage();
  return navigator.language.startsWith(code) ? navigator.language : { en: 'en-US', es: 'es-ES' }[code];
}

const powerPoint = (name) => exportPptx(seenColors(), { name, t, language: spelling(), isDark });

const text = (value) => new TextEncoder().encode(value);
const swatches = () => namedColors(seenColors(), { roles: t.roles, chart: t.exports.chart });

// The formats of the Export window, by group. Each one is saved as a file of its type,
// or copied. Those for the web have both versions of the palette.
const EXPORTS = {
  slides: {
    pptx: { save: powerPoint },
    oxt: { save: (name) => exportOxt(swatches(), name, { language: getLanguage() }) },
  },
  design: {
    gpl: { save: (name) => text(exportGpl(swatches(), name)) },
    ase: { save: () => exportAse(swatches()) },
    svg: { save: (name) => text(exportSvg(seenColors(), { title: name, subtitle: t.exports.sheetSubtitle, colors: t.ui.colors, charts: t.ui.charts, roles: t.roles, chart: t.exports.chart })) },
  },
  web: {
    css: { copy: () => exportCss(open.result, darkOf(open.result)) },
    tailwind: { copy: () => exportTailwind(open.result, darkOf(open.result)) },
    tokens: { save: (name) => text(exportTokens(open.result, darkOf(open.result), name)), type: 'json', hasBoth: true },
  },
};

async function exportAs(format, { save, copy: copied, type = format, hasBoth = false }) {
  $('export-dialog').close();
  if (copied) return copy(copied(), t.exports[format].name);
  return saveAs(hasBoth ? openName() : seenName(), type, save);
}

function saveGradient(gradient) {
  const name = [t.ui.gradient, ...[gradient.from, gradient.to].map((rgb) => formatHex(rgb).slice(1))].join(' ');
  return saveAs(name, 'pptx', () => exportGradientPptx(gradient, { name, t, language: spelling() }));
}

// `make(name)` returns the bytes.
async function saveAs(name, type, make) {
  try {
    const saved = await saveFile({ name, type, bytes: make(name) });
    if (saved) notify(fill('exported', saved));
  } catch (error) {
    console.error(error);
    notify(t.ui.exportFailed);
  }
}

function openExport(event) {
  $('export-title').textContent = t.exports.title;
  $('export-name').textContent = seenName();
  $('export-groups').replaceChildren(...Object.entries(EXPORTS).map(([group, formats]) => element('section', {},
    element('h3', { textContent: t.exports.groups[group] }),
    ...Object.entries(formats).map(([format, how]) => element('div', { className: 'export-row' },
      element('div', {}, element('b', { textContent: t.exports[format].name }), element('p', { textContent: t.exports[format].about })),
      button(t.exports[how.copy ? 'copy' : 'save'], () => exportAs(format, how)))))));
  openDialog($('export-dialog'), event);
  $('export-dialog').focus(); // the window, so that no format looks chosen; Tab goes to the first
}

// --- Drawing

// The name is the button, and its area covers the whole card.
const card = (name, about, { system, picture = null, onclick }, ...extra) => element('li', { className: 'card' },
  button(name, onclick, { className: 'choose' }), element('p', { textContent: about }), mockup(summary(t.sample, picture !== null), system, picture), ...extra);

function drawProposals() {
  const picture = mode === 'image' ? imagePanel.picture() : null;
  $('proposals').replaceChildren(...proposals.map((base) => {
    const { name, about } = t.proposals[base.id];
    const onclick = (event) => openItem({ base, start, history: createHistory(UNADJUSTED), result: base.system, palette: null, picture }, event.target);
    return card(name, about, { system: base.system, picture, onclick });
  }));
}

const drawLibraryCount = () => { $('library-count').textContent = library.length || ''; };

function openPalette(palette, card) {
  openItem({ base: palette.base, start: palette.start, history: createHistory(palette.adjustments), result: palette.result, palette, picture: null }, card);
}

function drawLibrary() {
  const date = new Intl.DateTimeFormat(getLanguage(), { dateStyle: 'medium' });
  $('library-empty').hidden = library.length > 0;
  $('palettes').replaceChildren(...library.toSorted((a, b) => b.modified - a.modified).map((palette) => card(
    palette.name, date.format(palette.modified), { system: palette.result, onclick: (event) => openPalette(palette, event.target) },
    element('div', { className: 'actions' }, ...[
      ['rename', (event) => { openPalette(palette, event.target); $('palette-name').select(); }],
      ['duplicate', () => duplicatePalette(palette)],
      ['remove', () => deletePalette(palette)],
    ].map(([key, run]) => button(t.ui[key], run, { ariaLabel: `${t.ui[key]}: ${palette.name}` }))),
  )));
}

function colorItem(name, rgb) {
  const hex = formatHex(rgb), swatch = element('i');
  swatch.style.background = hex;
  return element('li', {}, element('button', { type: 'button', className: 'color', onclick: () => copy(hex) },
    swatch, element('span', { textContent: name }), element('code', { textContent: hex })));
}

function drawDetail(options) {
  const { palette, result, base, picture } = open, proposal = t.proposals[base.id];
  $('detail-name').hidden = $('save').hidden = palette !== null;
  $('palette-name').hidden = palette === null;
  $('detail-name').textContent = proposal?.name;
  if (palette && document.activeElement !== $('palette-name')) $('palette-name').value = palette.name;
  $('detail-about').textContent = palette ? fill('basedOn', proposal?.name ?? base.id) : proposal.about;
  $('back-text').textContent = t.ui[returnTo.view === 'library' ? 'backToLibrary' : 'back'];
  for (const input of $('versions').querySelectorAll('input')) input.checked = (input.value === 'dark') === isDark;
  // The adjustments are made on the light version, and the dark one follows.
  panel.draw(result, t, { ...options, isDark });
  const seen = seenColors();
  $('views').replaceChildren(...Object.entries({ website, application, slide }).map(([name, html]) =>
    element('figure', {}, element('figcaption', { textContent: t.ui[name] }), mockup(html(t.sample, picture !== null), seen, picture))));
  $('colors').replaceChildren(...SHOWN_ROLES.map((role) => colorItem(t.roles[role], seen.roles[role])));
  $('charts').replaceChildren(...seen.charts.map((rgb, i) => colorItem(String(i + 1), rgb)));
}

function draw(options) {
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = t.ui[node.dataset.text];
  for (const node of document.querySelectorAll('[role="tab"]')) node.dataset.bold = node.textContent; // see app.css
  for (const node of document.querySelectorAll('[data-label]')) node.ariaLabel = t.ui[node.dataset.label];
  $('eyedropper').title = t.ui.eyedropper;
  $('show-settings').title = t.ui.settings;
  drawAbout(t);
  drawLibraryCount();
  drawVisit();
  const draws = {
    start() { drawStart(); drawProposals(); },
    color: () => colorTool.draw(t),
    library: drawLibrary,
    detail: () => drawDetail(options),
  };
  for (const [name, drawView] of Object.entries(draws)) {
    $(name).hidden = name !== view;
    if (name === view) drawView();
  }
  const section = view === 'detail' ? returnTo.view : view;
  for (const name of ['start', 'color', 'library']) $(`show-${name}`).ariaCurrent = section === name ? 'page' : null;
}

// --- Moving around

let returnTo = { view: 'start', scroll: 0, index: 0 };

function openItem(item, from) {
  popover.close();
  const cards = [...document.querySelectorAll(`#${view} .card`)];
  returnTo = { view, scroll: scrollY, index: cards.indexOf(from.closest('.card')) };
  open = item;
  view = 'detail';
  draw({ fresh: true });
  scrollTo(0, 0);
  (item.palette ? $('back') : $('detail-name')).focus();
}

function show(name) {
  popover.close();
  endChoice();
  if (name !== 'color') visit = null;
  if (document.activeElement === $('palette-name')) document.activeElement.blur(); // accepts the name
  view = name;
  open = null;
  draw();
  scrollTo(0, 0);
}

function goBack() {
  const { scroll, index } = returnTo;
  show(returnTo.view);
  // The palette just changed is now the first one.
  const cards = document.querySelectorAll(`#${view} .choose`);
  (cards[view === 'library' ? 0 : index])?.focus({ preventScroll: true });
  if (view === 'start') scrollTo(0, scroll);
}

function drawStart() {
  showTabs(startTabs, mode);
  $('color-form').hidden = mode !== 'colors';
  $('image-empty').hidden = mode !== 'image' || imagePanel.hasImage();
  $('source-empty').hidden = mode !== 'file' || sourcePanel.hasSource();
  $('choose').hidden = proposals.length === 0;
  paletteInput.draw(starts.colors, t);
  imagePanel.draw(starts.image, t, mode === 'image');
  sourcePanel.draw(starts.file, t, mode === 'file');
  galleryPanel.draw(starts.gallery, t, mode === 'gallery');
}

// While a color is chosen in the Color tab for another view: how to go back to it.
let choosing = null; // { view, open, scroll }

function endChoice() {
  if (!choosing) return;
  choosing = null;
  colorTool.choose(null);
}

// See `openTool` in color-popover.js.
function chooseInTool({ anchor, what, rgb, use }) {
  const from = { view, open, scroll: scrollY }, owner = open && openName();
  show('color');
  choosing = from;
  colorTool.choose({
    rgb,
    what: () => (owner ? `${what()} · ${owner}` : what()),
    finish(chosen) {
      endChoice();
      ({ view, open } = from);
      draw();
      scrollTo(0, from.scroll);
      anchor.focus({ preventScroll: true });
      if (chosen && formatHex(chosen) !== formatHex(rgb)) use(chosen);
    },
  });
  $('tool-code').focus({ preventScroll: true });
}

// While the Color tab shows the gradient of a palette: how to go back to it.
let visit = null; // { open, scroll, name }

function drawVisit() {
  $('visit').hidden = !visit;
  if (visit) $('visit-what').textContent = $('visit-what').title = fill('visiting', visit.name);
}

function showGradient() {
  const { primary, accent } = seenColors().roles, from = { open, scroll: scrollY, name: seenName() };
  show('color');
  visit = from;
  drawVisit();
  colorTool.openGradient(primary, accent);
  $('tab-gradient').focus({ preventScroll: true });
}

function endVisit() {
  const { scroll } = visit;
  ({ open } = visit);
  visit = null;
  view = 'detail';
  draw();
  scrollTo(0, scroll);
  $('use-gradient').focus({ preventScroll: true });
}

// Sets the colors of one way to start, and shows it.
function setStart(colors, from) {
  starts[from] = colors;
  if (from === 'colors') localStorage.setItem('palette', formatPalette(colors));
  showMode(from);
}

function showMode(newMode) {
  if (newMode !== mode) popover.close();
  mode = newMode;
  start = starts[mode];
  // A file has more colors than the palette, for the faithful proposal.
  const more = mode === 'file' && sourcePanel.hasSource() ? moreColors(sourcePanel.found(), start) : null;
  // The first color of a file is the one that it uses most or names as the main one, so it leads.
  const options = mode === 'file' && start.length > 0 ? { parts: chooseParts(start, 0) } : {};
  proposals = start.length > 0 ? buildProposals(start, options, more) : [];
  drawStart();
  drawProposals();
}

function applyLanguage() {
  t = getLocale();
  popover.translate(t);
  document.documentElement.lang = $('language').value = getLanguage();
  draw();
}

// --- Images

let reading = 0; // to ignore an image or a file when another one comes after it

async function useImage(file) {
  const turn = ++reading;
  notify(t.ui.imageReading, { long: true });
  try {
    const image = await readImage(file);
    if (turn !== reading) return;
    hideNotice();
    if (view !== 'start') show('start');
    imagePanel.open(image);
    setStart(image.colors.map(({ rgb }) => rgb), 'image');
    if ($('image-panel').getBoundingClientRect().top < header.offsetHeight) scrollTo(0, 0);
  } catch (error) {
    console.error(error);
    if (turn === reading) notify(t.ui.imageFailed);
  }
}

// --- Files to read colors from

const READERS = { office: readOffice, palette: readPaletteFile, stylesheet: readStylesheetFile };

function useFile(file) {
  const kind = kindOf(file);
  if (kind === 'image') return useImage(file);
  if (kind) return useSource(file, READERS[kind]);
  notify(t.ui.sourceKind, { long: true });
}

async function useSource(file, read) {
  const turn = ++reading;
  notify(t.ui.sourceReading, { long: true });
  try {
    const source = await read(file);
    if (turn === reading) openSource({ name: file.name, isOffice: read === readOffice, ...source });
  } catch (error) {
    console.error(error);
    if (turn !== reading) return;
    sourceError(error);
  }
}

function sourceError(error) {
  if (error instanceof SourceError) notify(t.source[error.reason], { long: true });
  else notify(t.ui.sourceFailed);
}

// source: see source-panel.js
function openSource(source) {
  if (!source.found.length) return notify(t.ui.sourceNone);
  hideNotice();
  if (view !== 'start') show('start');
  sourcePanel.open(source);
  setStart(source.chosen, 'file');
  if ($('source-panel').getBoundingClientRect().top < header.offsetHeight) scrollTo(0, 0);
}

// Text pasted outside a text field is a style sheet only while that way is shown.
function pasteText(text) {
  if (view !== 'start' || mode !== 'file') return false;
  reading++;
  try {
    openSource({ name: null, ...readStylesheet(text) });
  } catch (error) {
    console.error(error);
    sourceError(error);
  }
  return true;
}

// --- Eyedropper

// `use` receives the colors, up to `max`.
async function pickFromScreen(max, use) {
  try {
    const hexes = await tiny.api.call('pickColors', { max });
    if (hexes === 'denied') {
      const askAgain = async () => {
        await tiny.api.call('forgetDenied').catch(console.error);
        pickFromScreen(max, use);
      };
      notify(t.ui.eyedropperDenied, { action: { text: t.ui.eyedropperAskAgain, run: askAgain } });
    } else if (hexes) use(hexes.map(parseHex));
  } catch (error) {
    console.error(error);
    notify(t.ui.eyedropperFailed);
  }
}

// Get it ready as soon as someone reaches one of its buttons.
for (const type of ['pointerover', 'focusin']) addEventListener(type, (event) => {
  if (event.target.closest?.('.eyedropper')) tiny.api.call('prepareEyedropper');
});

const canPick = async () => (tiny.capabilities.can('app.captureScreen') && tiny.capabilities.can('app.mousePosition'))
  || tiny.api.call('canUsePortal');

async function offerEyedropper() {
  if (!globalThis.tiny) return; // the page opened in a browser
  await tiny.capabilities.ready;
  document.body.classList.toggle('can-pick', await canPick());
}

// --- Events

const pickOne = (use) => pickFromScreen(1, ([rgb]) => use(rgb));
const popover = createColorPopover({
  pickFromScreen: pickOne,
  openTool: chooseInTool,
});
const paletteInput = createPaletteInput((colors) => setStart(colors, 'colors'), popover);
const imagePanel = createImagePanel((colors) => setStart(colors, 'image'), drawProposals);
const sourcePanel = createSourcePanel((colors) => setStart(colors, 'file'));
const galleryPanel = createGalleryPanel((colors) => setStart(colors, 'gallery'), (colors) => {
  setStart(colors, 'colors');
  startTabs.find((tab) => tab.value === 'colors').focus(); // the button just pressed is gone
});
const colorTool = createColorTool({
  copy,
  notify,
  pickFromScreen: pickOne,
  create(colors) { show('start'); setStart(colors, 'colors'); },
  saveGradient,
});
createFileInput(useFile, pasteText, (key) => notify(t.ui[key], { long: true }));
let changed = null; // the item just adjusted, which may no longer be open
const drawChange = oncePerFrame(() => {
  applyAdjustments(changed);
  if (view === 'start') drawLibraryCount(); else draw();
});
const adjusted = () => { changed = open; drawChange(); };
const panel = createAdjustPanel(() => open.history, {
  onChange: adjusted,
  onDone() { if (open.unnamed) adjusted(); }, // to settle its name
}, pickOne, popover);

drawEyedropper($('eyedropper'));
drawEyedropper($('tool-eyedropper'));
drawGear($('show-settings'));
$('show-settings').addEventListener('click', (event) => openDialog($('settings'), event));
$('eyedropper').addEventListener('click', () => pickFromScreen(MAX_COLORS, (colors) => setStart(colors, 'colors')));
$('surprise').addEventListener('click', () => setStart([randomColor()], 'colors'));
const startTabs = createTabs($('start-modes'), showMode);
$('show-start').addEventListener('click', () => show('start'));
$('show-color').addEventListener('click', () => show('color'));
$('show-library').addEventListener('click', () => show('library'));
$('back').addEventListener('click', goBack);
$('versions').addEventListener('change', (event) => { isDark = event.target.value === 'dark'; draw(); });
$('save').addEventListener('click', () => { addToLibrary(open, { automatic: false }); draw(); $('back').focus(); });
$('palette-name').addEventListener('change', renamePalette);
$('palette-name').addEventListener('keydown', (event) => { if (event.key === 'Enter') $('palette-name').blur(); });
$('export').addEventListener('click', openExport);
$('use-gradient').addEventListener('click', showGradient);
$('visit-back').addEventListener('click', endVisit);
$('theme').addEventListener('change', () => applyTheme($('theme').value));
$('language').addEventListener('change', () => {
  saveLanguage($('language').value);
  applyLanguage();
});
addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return; // it closes with Esc by itself
  // In the search field, Esc clears it first.
  if ((choosing || visit) && event.key === 'Escape' && !(event.target.type === 'search' && event.target.value)) {
    event.preventDefault();
    return $(choosing ? 'choice-cancel' : 'visit-back').click();
  }
  if (view !== 'detail') return;
  if (event.key === 'Escape') return goBack();
  // Text fields have their own undo.
  if (!(event.ctrlKey || event.metaKey) || event.target.type === 'text') return;
  const key = event.key.toLowerCase();
  if (key === 'z' || key === 'y') {
    event.preventDefault();
    if (key === 'y' || event.shiftKey) panel.redo(); else panel.undo();
  }
});

fitWindow().catch(console.error);
applyTheme();
$('theme').value = getTheme();
showMode('colors');
applyLanguage();
startAbout(() => t).catch(console.error);
offerEyedropper();
loading.then(() => draw(), (error) => {
  console.error(error);
  notify(t.ui.loadFailed, { long: true });
});
