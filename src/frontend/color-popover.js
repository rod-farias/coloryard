// SPDX-License-Identifier: GPL-3.0-or-later
//
// The panel that opens beside a color to change it, instead of the picker of the
// system: the controls of the Color tab with only what is needed to choose.
import { createColorPicker } from './color-picker.js';
import { $, button, element } from './dom.js';
import { readCode } from './engine/codes.js';
import { formatHex, parseHex } from './engine/color.js';
import { drawEyedropper } from './icons.js';
import { readRecent, rememberColor, SHOWN_RECENT } from './recent.js';

// MARGIN from the edges of the window. Below its color, the panel may come as close as
// SNUG to the bottom edge before the page scrolls: a few pixels are not worth moving it.
const GAP = 8, MARGIN = 12, SNUG = 4;

// A button that shows a color and opens the panel.
export function colorButton() {
  const swatch = element('i'), node = button('', null, { className: 'color-button', ariaHasPopup: 'dialog', ariaExpanded: 'false' });
  node.append(swatch);
  return { node, set(rgb) { swatch.style.background = rgb ? formatHex(rgb) : ''; } };
}

// `pickFromScreen(use)` passes a color taken with the eyedropper, and `openTool`
// goes on choosing in the Color tab: it receives { anchor, what, rgb, use }, where
// `use(rgb)` changes the color. Returns { toggle, refresh, close, translate }.
export function createColorPopover({ pickFromScreen, openTool }) {
  let opened = null; // { anchor, what, color, onInput, onDone, undo }; see `toggle`
  let busy = false; // a change is under way, so the picker is ahead of the app
  let changed = false;
  let t = null;

  const panel = $('color-popover');
  const picker = createColorPicker((rgb) => {
    busy = changed = true;
    code.value = formatHex(rgb);
    opened?.onInput(rgb);
  }, () => {
    busy = false;
    opened?.onDone();
    refresh();
  });
  const code = element('input', { type: 'text', spellcheck: false, autocomplete: 'off' });
  const eyedropper = button('', () => pickFromScreen(choose), { className: 'eyedropper' });
  const recent = element('ul', { className: 'recent' });
  const more = button('', () => {
    const { anchor, what, color, onInput, onDone } = opened;
    close();
    openTool({ anchor, what, rgb: color(), use(rgb) { onInput(rgb); onDone(); } });
  }, { className: 'more' });
  const cancel = button('', () => {
    const { undo } = opened;
    changed = false; // nor is it a recent color
    busy = false;
    undo();
    close({ focus: true });
  });
  const accept = button('', () => close({ focus: true }));
  drawEyedropper(eyedropper);
  panel.append(picker.box, element('div', { className: 'popover-code' }, code, eyedropper), recent, more,
    element('div', { className: 'popover-buttons' }, cancel, accept));

  // A color chosen in one step.
  function choose(rgb) {
    if (!opened) return;
    changed = true;
    opened.onInput(rgb);
    opened.onDone();
    refresh();
  }

  code.addEventListener('change', () => {
    const found = readCode(code.value);
    code.ariaInvalid = String(!found);
    if (found) choose(found.rgb);
  });

  // The app may have changed the color, as when a background is too dark.
  function refresh() {
    if (!opened || busy) return;
    const rgb = opened.color();
    picker.set(rgb);
    code.value = formatHex(rgb);
    code.ariaInvalid = 'false';
  }

  function drawRecent() {
    const colors = readRecent().slice(0, SHOWN_RECENT);
    recent.hidden = colors.length === 0;
    recent.replaceChildren(...colors.map((hex) => {
      const node = button('', () => choose(parseHex(hex)), { ariaLabel: hex, title: hex });
      node.style.background = hex;
      return element('li', {}, node);
    }));
  }

  // Below the color or, if it does not fit, above, or else at one side;
  // always inside the window. Only where none fits does the page scroll.
  // It is placed on the page, so it moves with its color.
  function place() {
    const at = opened.anchor.getBoundingClientRect(), { width, height } = panel.getBoundingClientRect();
    const wide = document.documentElement.clientWidth, tall = document.documentElement.clientHeight;
    let left = Math.max(MARGIN, Math.min(at.left, wide - width - MARGIN)), top = at.bottom + GAP, scroll = 0;
    if (top + height > tall - SNUG) {
      const right = at.right + GAP, before = at.left - GAP - width;
      const side = right + width <= wide - MARGIN ? right : before >= MARGIN ? before : null;
      if (at.top - GAP - height >= MARGIN) top = at.top - GAP - height;
      else if (side !== null && height + 2 * MARGIN <= tall) {
        left = side;
        top = Math.min(at.top, tall - MARGIN - height);
      } else scroll = Math.min(at.top - MARGIN, top + height - tall + MARGIN);
    }
    panel.style.left = `${left + scrollX}px`;
    panel.style.top = `${top + scrollY}px`;
    if (scroll) scrollBy(0, scroll);
  }

  function close({ focus = false } = {}) {
    if (!opened) return;
    const { anchor, color, onDone } = opened;
    if (busy) onDone();
    if (changed) rememberColor(formatHex(color()));
    opened = null;
    busy = false;
    panel.hidden = true;
    anchor.ariaExpanded = 'false';
    if (focus) anchor.focus();
  }

  // Before the others: Esc cancels only the panel, not the view behind it.
  addEventListener('keydown', (event) => {
    if (!opened) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      cancel.click();
    } else if (event.key === 'Tab') {
      // The panel is at the end of the page, so Tab goes around inside it.
      const stops = [...panel.querySelectorAll('button, input, [tabindex]')].filter((node) => node.offsetParent);
      const at = stops.indexOf(document.activeElement), next = at + (event.shiftKey ? -1 : 1);
      if (at >= 0 && stops[next]) return;
      event.preventDefault();
      stops.at(event.shiftKey ? -1 : 0).focus();
    }
  }, { capture: true });
  addEventListener('pointerdown', ({ target }) => {
    if (opened && !panel.contains(target) && !opened.anchor.contains(target)) close();
  }, { capture: true });
  addEventListener('resize', () => { if (opened) place(); });

  return {
    // Opens the panel beside `anchor`, or closes it if it was there. `color()` returns
    // the color now in the app, `onInput(rgb)` receives each change and `onDone()` tells
    // when the person lets go. `label` names the panel, and `what()` just the color.
    // `begin()` is called on opening, and returns how to undo all that changes until
    // the panel closes, for Cancel. A click outside it keeps the changes, as OK does.
    toggle({ anchor, label, what, color, onInput, onDone = () => {}, begin = () => () => {} }) {
      const again = opened?.anchor === anchor;
      close({ focus: again });
      if (again) return;
      opened = { anchor, what, color, onInput, onDone, undo: begin() };
      changed = false;
      anchor.ariaExpanded = 'true';
      panel.ariaLabel = label;
      panel.hidden = false;
      drawRecent();
      refresh();
      place();
      picker.focus();
    },
    refresh,
    close,
    translate(locale) {
      t = locale;
      picker.translate(t);
      code.ariaLabel = t.ui.toolCode;
      eyedropper.ariaLabel = eyedropper.title = t.ui.toolEyedropper;
      recent.ariaLabel = t.ui.recent;
      more.textContent = t.ui.popoverMore;
      cancel.textContent = t.ui.popoverCancel;
      accept.textContent = t.ui.popoverOk;
    },
  };
}
