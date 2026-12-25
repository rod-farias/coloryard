// SPDX-License-Identifier: GPL-3.0-or-later
//
// The controls that adjust the chosen proposal.
import { colorButton } from './color-popover.js';
import { $ } from './dom.js';
import { asBackground, isAdjusted, UNADJUSTED } from './engine/adjust.js';
import { fitToGamut, formatHex, oklchToRgb, parseColor, parseHex, rgbToOklch } from './engine/color.js';
import { drawEyedropper } from './icons.js';

const COLORS = ['primary', 'accent', 'background'];
const SLIDERS = ['warmth', 'vividness'];
const PERCENT = 100;

function colorControl() {
  const box = document.createElement('div');
  box.className = 'own-color';
  box.innerHTML = '<span></span><input type="text" spellcheck="false" autocomplete="off"><button type="button" class="own-button">↺</button>';
  const [name, code, restore] = box.children, picker = colorButton();
  code.before(picker.node);
  const eyedropper = document.createElement('button');
  eyedropper.type = 'button';
  eyedropper.className = 'eyedropper own-button';
  restore.before(eyedropper);
  return { box, name, picker, code, eyedropper, restore };
}

// `getHistory` returns the history (see history.js) of the adjustments on show, and
// `onChange` is called after each change to it, and `onDone` when a drag ends. `pickFromScreen` passes the color
// taken with the eyedropper to the function it receives, and `popover` is that of
// color-popover.js. Returns { draw, undo, redo }.
export function createAdjustPanel(getHistory, { onChange, onDone }, pickFromScreen, popover) {
  const controls = Object.fromEntries(COLORS.map((role) => [role, colorControl()]));
  $('adjust-colors').append(...COLORS.map((role) => controls[role].box));
  let shown = {}; // the colors on show, by role
  let message = null; // key of a text in `ui`, or null for the usual hint

  function change(changes, group) {
    const history = getHistory();
    history.set({ ...history.now, ...changes }, group);
    onChange();
  }
  const endGroup = () => {
    getHistory().endGroup();
    onDone();
  };
  const move = (action) => () => {
    message = null;
    getHistory()[action]();
    onChange();
  };

  function chooseColor(role, rgb, group) {
    const final = role === 'background' ? asBackground(rgb) : rgb;
    message = final === rgb ? null : 'lightBackground';
    change({ [role]: final }, group);
  }

  for (const role of COLORS) {
    const { picker, code, eyedropper, restore } = controls[role];
    drawEyedropper(eyedropper);
    eyedropper.addEventListener('click', () => pickFromScreen((rgb) => chooseColor(role, rgb)));
    picker.node.addEventListener('click', () => popover.toggle({
      anchor: picker.node,
      label: picker.node.ariaLabel,
      what: () => texts.roles[role],
      color: () => getHistory().now[role] ?? shown[role],
      onInput: (rgb) => chooseColor(role, rgb, role),
      onDone: endGroup,
      begin() {
        const history = getHistory(), mark = history.mark();
        return () => {
          history.back(mark);
          message = null;
          onChange();
        };
      },
    }));
    code.addEventListener('change', () => {
      const rgb = parseColor(code.value);
      if (rgb) return chooseColor(role, parseHex(formatHex(oklchToRgb(fitToGamut(rgbToOklch(rgb))))));
      message = 'invalid';
      code.ariaInvalid = 'true';
      showMessage();
    });
    restore.addEventListener('click', () => {
      if (getHistory().now[role] === null) return;
      message = null;
      change({ [role]: null });
      code.focus(); // the button has just disappeared
    });
  }
  for (const name of SLIDERS) {
    $(name).addEventListener('input', () => change({ [name]: $(name).value / PERCENT }, name));
    $(name).addEventListener('change', endGroup);
  }
  const undo = move('undo'), redo = move('redo');
  $('undo').addEventListener('click', undo);
  $('redo').addEventListener('click', redo);
  $('reset').addEventListener('click', () => {
    if (!isAdjusted(getHistory().now)) return;
    message = null;
    change(UNADJUSTED);
  });

  let texts, onDark = false;
  const showMessage = () => { $('adjust-message').textContent = texts.ui[message ?? (onDark ? 'adjustDark' : 'adjustHint')]; };

  // `system` is the adjusted one, and `t` the locale. `fresh` forgets old messages, and
  // `isDark` says that the dark version is on show, which the adjustments also change.
  function draw(system, t, { fresh = false, isDark = false } = {}) {
    texts = t;
    onDark = isDark;
    if (fresh) message = null;
    shown = system.roles;
    const history = getHistory(), { now } = history;
    const enable = (button, enabled) => { button.ariaDisabled = String(!enabled); };
    for (const role of COLORS) {
      const { name, picker, code, eyedropper, restore } = controls[role];
      const label = (key) => t.ui[key].replace('{what}', t.roles[role]);
      name.textContent = t.roles[role];
      picker.node.ariaLabel = picker.node.title = label('pick');
      code.ariaLabel = label('code');
      eyedropper.ariaLabel = eyedropper.title = label('eyedropperFor');
      restore.ariaLabel = restore.title = label('restore');
      picker.set(system.roles[role]);
      code.value = formatHex(system.roles[role]);
      code.ariaInvalid = 'false';
      enable(restore, now[role] !== null);
    }
    for (const name of SLIDERS) $(name).value = Math.round(now[name] * PERCENT);
    enable($('undo'), history.canUndo);
    enable($('redo'), history.canRedo);
    enable($('reset'), isAdjusted(now));
    showMessage();
    popover.refresh();
  }
  return { draw, undo, redo };
}
