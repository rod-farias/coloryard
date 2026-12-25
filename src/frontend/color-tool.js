// SPDX-License-Identifier: GPL-3.0-or-later
//
// The Color tab: one color and, below it, one of five views: its codes in other programs,
// the colors that combine with it, its contrast with another, a gradient to another, and
// colors by name.
import { createColorPicker } from './color-picker.js';
import { createContrastView } from './contrast-view.js';
import { $, button, createTabs, element, openDialog, showTabs } from './dom.js';
import { FORMATS, readCode } from './engine/codes.js';
import { formatHex, parseHex } from './engine/color.js';
import { nearestNamed, searchNamed } from './engine/named-colors.js';
import { colorName } from './engine/names.js';
import { createGradientView } from './gradient-view.js';
import { createHarmonyView } from './harmony-view.js';
import { readRecent, rememberColor, SHOWN_RECENT, writeRecent } from './recent.js';

const LABELS = { hex: 'HEX', rgb: 'RGB', hsl: 'HSL', oklch: 'OKLCH', csharp: 'C#', xaml: 'XAML', win32: 'Win32', cmyk: 'CMYK' };
const LISTS = { css: () => true, dotnet: ({ dotnet }) => dotnet !== null, classic: ({ classic }) => classic };

const PAIRS = ['contrast', 'gradient']; // the views with two colors, which they keep

const swatch = (rgb) => {
  const node = element('i');
  node.style.background = formatHex(rgb);
  return node;
};

// `copy(text)` copies and tells it. `pickFromScreen(use)` passes a color taken with the
// eyedropper, `create(colors)` starts a palette, `saveGradient` is the `savePptx`
// of gradient-view.js and `notify` shows a message. Returns
// { draw, open, openGradient, choose }.
export function createColorTool({ copy, notify, pickFromScreen, create, saveGradient }) {
  let t = null;
  let rgb = parseHex(localStorage.getItem('color') ?? '') ?? parseHex('#1f4e9e');
  let before = rgb; // the color before the last change, to compare and to go back
  let start = rgb; // the color when the change under way began
  let message = null; // { key, what }, or null for the hint
  let typing = false;
  let choice = null; // see `choose`
  let view = 'codes';
  let waiting = { contrast: rgb, gradient: rgb }; // chosen in other views, for when these open; see `enter`
  const tool = document.querySelector('.tool');

  const picker = createColorPicker(
    (color) => { message = null; show(color); },
    (color) => { message = null; show(color); done(); },
  );
  $('tool-picker').append(picker.box);
  picker.set(rgb);

  function show(color) {
    rgb = color;
    if (!PAIRS.includes(view)) waiting = { contrast: rgb, gradient: rgb };
    picker.set(rgb);
    drawColor();
  }

  // A change ends: what was there before it can be compared and brought back.
  function done() {
    if (formatHex(rgb) !== formatHex(start)) before = start;
    start = rgb;
    localStorage.setItem('color', formatHex(rgb));
    drawColor();
  }

  function remember() {
    rememberColor(formatHex(rgb));
    drawRecent();
    drawKeep();
  }

  // Off while the color is already the first of the recent ones.
  function drawKeep() {
    $('tool-keep').ariaDisabled = String(readRecent()[0] === formatHex(rgb));
  }

  // Goes to a color in one step. The recent ones keep their order.
  function open(color, { keep = true } = {}) {
    message = null;
    show(color);
    done();
    if (keep) remember();
  }

  // --- Code

  function read(final) {
    const found = readCode($('tool-code').value);
    message = found ? { key: 'readAs', what: found.format === 'name' ? t.ui.colorNameFormat : LABELS[found.format] }
      : final ? { key: 'notRead' } : null;
    typing = !final || !found; // leave the text as the person wrote it
    if (found) show(found.rgb); else drawColor();
    typing = false;
    if (final && found) { done(); remember(); }
  }
  $('tool-code').addEventListener('input', () => read(false));
  $('tool-code').addEventListener('change', () => read(true));
  $('tool-eyedropper').addEventListener('click', () => pickFromScreen(open));
  $('tool-before').addEventListener('click', () => open(before, { keep: false }));
  $('tool-keep').addEventListener('click', () => { if ($('tool-keep').ariaDisabled !== 'true') remember(); });
  $('tool-create').addEventListener('click', () => { remember(); create([rgb]); });

  // --- Codes

  const codes = FORMATS.map(({ id, write }) => {
    const code = element('code'), note = element('span', { className: 'note' });
    const node = button('', () => { copy(write(rgb)); remember(); });
    node.append(element('b', { textContent: LABELS[id] }), code, note);
    return { id, write, node, code, note };
  });
  $('codes').append(...codes.map(({ node }) => element('li', {}, node)));

  // --- Views below the color

  const views = {
    codes: { draw() {} }, // drawn with the color
    harmony: createHarmonyView({ open: (color) => open(color), create(colors) { remember(); create(colors); } }),
    contrast: createContrastView({ open: (color) => open(color), pickFromScreen }),
    gradient: createGradientView({ open: (color) => open(color), pickFromScreen, copy, savePptx: saveGradient }),
    names: { draw() {} }, // the list does not depend on the color
  };
  const tabs = createTabs($('tool-tabs'), (value) => {
    if (value === view) return;
    view = value;
    if (PAIRS.includes(view)) enter(); else drawView();
  });

  // Contrast and Gradient open as they were left, and the picker takes the color chosen in
  // them. A color chosen meanwhile in the other views goes in, as does, while choosing for
  // a palette, the one of the picker: it must not change with the tab.
  function enter() {
    take(views[view].enter(choice ? rgb : waiting[view]));
  }

  // The view open brings its own color to the picker.
  function take(color) {
    waiting[view] = null;
    if (formatHex(color) === formatHex(rgb)) return drawView();
    message = null;
    before = start = color; // not a change to go back from
    localStorage.setItem('color', formatHex(color));
    show(color);
  }

  // Codes, Combinations, Contrast and Gradient share one place, and those not on show
  // only become invisible: the panel keeps the height of the tallest, so it does not jump
  // when the tab changes. That is why the four are always drawn. The names make a long list of
  // their own.
  const STACKED = ['codes', 'harmony', 'contrast', 'gradient'];

  function drawView() {
    showTabs(tabs, view);
    const stacked = STACKED.includes(view);
    $('tool-views').hidden = !stacked;
    $('tool-names').hidden = stacked;
    for (const id of STACKED) $(`tool-${id}`).classList.toggle('away', id !== view);
    for (const id of stacked ? STACKED : [view]) views[id].draw(id !== view && PAIRS.includes(id) ? null : rgb, t);
  }

  // --- Names

  const search = () => drawNames();
  $('names-search').addEventListener('input', search);
  $('names-list').addEventListener('change', search);

  function drawNames() {
    const list = $('names-list').value;
    const colors = searchNamed($('names-search').value, t.colorNames).filter(LISTS[list]);
    $('names-empty').hidden = colors.length > 0;
    $('names').replaceChildren(...colors.map((color) => {
      const name = list === 'css' ? color.css : color.dotnet;
      const node = button('', () => {
        open(color.rgb);
        if (!tool.classList.contains('fitted')) scrollTo(0, 0); // otherwise the color is in view
      }, { className: 'color' });
      node.append(swatch(color.rgb), element('span', { textContent: name }), element('code', { textContent: color.hex }));
      return element('li', {}, node);
    }));
  }

  // --- Drawing

  const recentItem = (hex, onclick) => {
    const node = button('', onclick, { ariaLabel: hex, title: hex });
    node.style.background = hex;
    return element('li', {}, node);
  };

  function drawRecent() {
    const recent = readRecent();
    $('tool-recent').hidden = recent.length === 0;
    $('recent').replaceChildren(...recent.slice(0, SHOWN_RECENT).map((hex) => recentItem(hex, () => open(parseHex(hex), { keep: false }))));
    $('recent-more').hidden = recent.length <= SHOWN_RECENT;
    $('recent-more').textContent = t.ui.recentAll.replace('{n}', recent.length);
    if ($('recent-dialog').open) drawAllRecent();
  }

  // --- All the recent colors, in a window

  function openAllRecent(click) {
    drawAllRecent();
    openDialog($('recent-dialog'), click);
    $('recent-dialog').focus(); // the window, so that no color looks chosen; Tab goes to the first
    $('recent-all').scrollTop = 0;
  }

  function drawAllRecent() {
    const recent = readRecent();
    $('recent-title').textContent = t.ui.recentTitle.replace('{n}', recent.length);
    $('recent-trim').textContent = t.ui.recentTrim.replace('{n}', SHOWN_RECENT);
    $('recent-trim').hidden = recent.length <= SHOWN_RECENT;
    $('recent-all').replaceChildren(...recent.map((hex) => recentItem(hex, () => {
      $('recent-dialog').close();
      open(parseHex(hex), { keep: false });
    })));
  }

  $('recent-more').addEventListener('click', openAllRecent);

  $('recent-trim').addEventListener('click', (click) => {
    const recent = readRecent();
    writeRecent(recent.slice(0, SHOWN_RECENT));
    $('recent-dialog').close();
    drawRecent();
    // The link that opened the window is hidden now. From the keyboard, the place is the last color.
    if (click.detail === 0) $('recent').lastElementChild.firstChild.focus();
    else document.activeElement.blur();
    // Colors used in the meantime stay first.
    const undo = () => {
      const now = readRecent();
      writeRecent([...now, ...recent.filter((hex) => !now.includes(hex))]);
      drawRecent();
    };
    notify(t.ui.recentTrimmed.replace('{n}', recent.length - SHOWN_RECENT), { action: { text: t.ui.undo, run: undo } });
  });

  function drawColor() {
    const hex = formatHex(rgb), { names, exact } = nearestNamed(rgb);
    if (!typing && message?.key !== 'notRead') $('tool-code').value = message?.key === 'readAs' ? $('tool-code').value : hex;
    $('tool-code').ariaInvalid = String(message?.key === 'notRead');
    $('tool-message').classList.toggle('error', message?.key === 'notRead');
    $('tool-message').textContent = t.ui[message?.key ?? 'toolHint'].replace('{what}', message?.what);
    $('tool-now').style.background = hex;
    $('tool-before').style.background = formatHex(before);
    $('tool-before').ariaLabel = $('tool-before').title = `${t.ui.toolBefore}: ${formatHex(before)}`;
    $('tool-family').textContent = t.colorNames[colorName(rgb)];
    $('tool-name').replaceChildren(`${t.ui[exact ? 'nameExact' : 'nameNearest']} `, ...names.flatMap((color, i) => {
      const link = button(color.css, () => (exact ? copy(color.css) : open(color.rgb)), { className: 'name' });
      if (!exact) link.prepend(swatch(color.rgb));
      return i ? [' / ', link] : [link];
    }));
    for (const { id, write, code, node, note } of codes) {
      code.textContent = write(rgb);
      note.textContent = t.formatNotes[id] ?? '';
      node.ariaLabel = `${t.ui.copyCode.replace('{what}', LABELS[id])}: ${code.textContent}`;
    }
    drawKeep();
    drawChoice();
    drawView();
  }

  // --- Choosing a color for another view

  function drawChoice() {
    $('choice').hidden = !choice;
    $('color').classList.toggle('choosing', choice !== null);
    if (!choice) return;
    $('choice-what').textContent = t.ui.choosing.replace('{what}', choice.what());
    $('choice-before').style.background = formatHex(choice.rgb);
    $('choice-now').style.background = $('choice-code').textContent = formatHex(rgb);
  }
  $('choice-use').addEventListener('click', () => {
    const { finish } = choice;
    remember();
    finish(rgb);
  });
  $('choice-cancel').addEventListener('click', () => choice.finish(null));

  // --- When the picker side fits in the window, the tool fills it and the page does not
  // move: the list of names scrolls inside, and the margins around the tool stay.

  const side = tool.firstElementChild, header = document.querySelector('header'), main = document.querySelector('main');
  const oneColumn = matchMedia('(max-width: 900px)');
  function fit() {
    const { paddingTop, paddingBottom } = getComputedStyle(main), { paddingTop: inside } = getComputedStyle(tool);
    // The header grows with the choice, when it wraps.
    const height = Math.floor(innerHeight - header.getBoundingClientRect().height - parseFloat(paddingTop) - parseFloat(paddingBottom));
    tool.style.setProperty('--fit-height', `${height}px`);
    tool.classList.toggle('fitted', !oneColumn.matches && side.offsetHeight + 2 * parseFloat(inside) <= height);
  }
  new ResizeObserver(fit).observe(side);
  new ResizeObserver(fit).observe(header);
  addEventListener('resize', fit);

  // A color that comes from elsewhere in the app.
  function bring(color, options) {
    waiting = { contrast: color, gradient: color };
    if (PAIRS.includes(view)) {
      views[view].enter(color);
      waiting[view] = null;
    }
    open(color, options);
  }

  return {
    open: bring,
    // Shows the gradient between two colors.
    openGradient(from, to) {
      view = 'gradient';
      take(views.gradient.put(from, to));
    },
    // Shows a bar to take the color back to where it is needed. `newChoice` is
    // { what, rgb, finish }: what() says which color it is, `rgb` is the one it has, and
    // finish() receives the new one, or null when the person cancels. Null ends it.
    choose(newChoice) {
      choice = newChoice;
      if (choice) bring(choice.rgb, { keep: false }); else drawChoice();
    },
    draw(locale) {
      const translated = locale !== t;
      t = locale;
      if (translated) {
        picker.translate(t);
        $('names-search').placeholder = t.ui.namesSearchHint;
        $('tool-eyedropper').title = t.ui.toolEyedropper;
        drawNames();
      }
      drawColor();
      drawRecent();
    },
  };
}
