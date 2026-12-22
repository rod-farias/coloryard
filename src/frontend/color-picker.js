// SPDX-License-Identifier: GPL-3.0-or-later
//
// The controls to choose a color by eye or by numbers: an area for saturation and
// brightness, the hue, and one slider for each value of RGB, HSL or OKLCH.
import { button, element } from './dom.js';
import { fitToGamut, formatHex, hslToRgb, hsvToRgb, oklchToRgb, parseHex, rgbToHsl, rgbToHsv, rgbToOklch } from './engine/color.js';

// For each mode, its values: name (a key of `channels` in the locales), maximum and step.
const MODES = {
  rgb: {
    values: [['red', 255, 1], ['green', 255, 1], ['blue', 255, 1]],
    read: ({ r, g, b }) => [r * 255, g * 255, b * 255],
    write: ([r, g, b]) => ({ r: r / 255, g: g / 255, b: b / 255 }),
  },
  hsl: {
    values: [['hue', 360, 1], ['saturation', 100, 1], ['lightness', 100, 1]],
    read: (rgb) => { const { h, s, l } = rgbToHsl(rgb); return [h, s * 100, l * 100]; },
    write: ([h, s, l]) => hslToRgb({ h, s: s / 100, l: l / 100 }),
    hue: 0,
  },
  oklch: {
    values: [['lightness', 100, 0.1], ['chroma', 0.33, 0.001], ['hue', 360, 0.1]],
    read: (rgb) => { const { l, c, h } = rgbToOklch(rgb); return [l * 100, c, h]; },
    write: ([l, c, h]) => oklchToRgb(fitToGamut({ l: l / 100, c, h })),
    hue: 2,
  },
};
const TRACK_STOPS = 12;
const HUES = `linear-gradient(to right, ${Array.from({ length: 7 }, (_, i) => `hsl(${i * 60} 100% 50%)`).join(', ')})`;

const clamp = (v, max) => Math.min(max, Math.max(0, v));
const exact = (rgb) => parseHex(formatHex(rgb));
const range = (max, step) => element('input', { type: 'range', min: 0, max, step });

// `onInput(rgb)` is called while the color changes, and `onDone(rgb)` when the person lets
// go of the control. Returns { box, set, focus, translate }; `set` does not call them.
export function createColorPicker(onInput, onDone) {
  let rgb = parseHex('#000000'), t = null, mode = 'rgb';
  // What the controls show. A gray has no hue, and black no saturation either, so they
  // are remembered: going through black does not lose the color.
  let hsv = rgbToHsv(rgb), values = MODES[mode].read(rgb);

  const thumb = element('i'), area = element('div', { className: 'picker-area', tabIndex: 0, role: 'slider' }, thumb);
  const hue = range(360, 1);
  hue.className = 'picker-hue';
  hue.style.setProperty('--track', HUES);
  const modes = Object.keys(MODES).map((name) => {
    const node = button(name.toUpperCase(), () => {
      mode = name;
      values = MODES[mode].read(rgb);
      draw();
    });
    node.dataset.bold = node.textContent; // see app.css
    return node;
  });
  const rows = [0, 1, 2].map((index) => {
    const name = element('span'), slider = range(1, 1), number = element('input', { type: 'number', min: 0 });
    slider.addEventListener('input', () => moveValue(index, Number(slider.value)));
    slider.addEventListener('change', finish);
    // Only the number is written over: the text of the person stays until the end.
    number.addEventListener('input', () => { if (number.value !== '') moveValue(index, clamp(Number(number.value), MODES[mode].values[index][1]), number); });
    number.addEventListener('change', finish);
    return { row: element('div', { className: 'picker-row' }, name, slider, number), name, slider, number };
  });
  const box = element('div', { className: 'picker' }, area, hue,
    element('div', { className: 'picker-modes', role: 'group' }, ...modes), ...rows.map(({ row }) => row));

  // At most once per frame, and always before `onDone`.
  let pending = false;
  function tell() {
    if (!pending) return;
    pending = false;
    onInput(rgb);
  }
  function announce() {
    if (!pending) requestAnimationFrame(tell);
    pending = true;
  }

  function moveHsv(changes) {
    hsv = { ...hsv, ...changes };
    rgb = exact(hsvToRgb(hsv));
    readValues();
    draw();
    announce();
  }

  function moveValue(index, value, typing) {
    values = values.with(index, value);
    rgb = exact(MODES[mode].write(values));
    readHsv();
    draw(typing);
    announce();
  }

  function readHsv() {
    const { h, s, v } = rgbToHsv(rgb);
    hsv = { h: s === 0 ? hsv.h : h, s: v === 0 ? hsv.s : s, v };
  }

  function readValues() {
    const { hue: place, read } = MODES[mode], old = values;
    values = read(rgb);
    if (place !== undefined && hsv.s * hsv.v === 0) values = values.with(place, old[place]);
  }

  // Now the numbers are those of the color, which may not reach what was asked for.
  function finish() {
    readValues();
    draw();
    tell();
    onDone(rgb);
  }

  // --- Area

  let dragging = false, nudged = false; // with the pointer, and with the keyboard
  function drag(event) {
    const { left, top, width, height } = area.getBoundingClientRect();
    moveHsv({ s: clamp((event.clientX - left) / width, 1), v: 1 - clamp((event.clientY - top) / height, 1) });
  }
  area.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    area.setPointerCapture(event.pointerId);
    drag(event);
  });
  area.addEventListener('pointermove', (event) => { if (dragging) drag(event); });
  for (const type of ['pointerup', 'pointercancel']) area.addEventListener(type, () => {
    if (!dragging) return;
    dragging = false;
    finish();
  });
  area.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!move || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const [s, v] = move.map((way) => way * (event.shiftKey ? 0.1 : 0.01));
    nudged = true;
    moveHsv({ s: clamp(hsv.s + s, 1), v: clamp(hsv.v + v, 1) });
  });
  // Holding a key is a single change.
  for (const type of ['keyup', 'blur']) area.addEventListener(type, () => {
    if (!nudged) return;
    nudged = false;
    finish();
  });
  hue.addEventListener('input', () => moveHsv({ h: Number(hue.value) }));
  hue.addEventListener('change', finish);

  // --- Drawing

  // The colors that a slider goes through while the other two values stay.
  function track(index, max) {
    const stops = Array.from({ length: TRACK_STOPS + 1 }, (_, i) => formatHex(MODES[mode].write(values.with(index, max * i / TRACK_STOPS))));
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }

  function draw(typing) {
    area.style.setProperty('--hue', formatHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 })));
    thumb.style.left = `${hsv.s * 100}%`;
    thumb.style.top = `${(1 - hsv.v) * 100}%`;
    thumb.style.background = formatHex(rgb);
    area.ariaValueNow = Math.round(hsv.s * 100);
    area.ariaValueText = formatHex(rgb);
    hue.value = hsv.h;
    modes.forEach((node, i) => { node.ariaPressed = String(Object.keys(MODES)[i] === mode); });
    rows.forEach(({ name, slider, number }, index) => {
      const [key, max, step] = MODES[mode].values[index], text = t?.channels[key] ?? key;
      name.textContent = slider.ariaLabel = number.ariaLabel = text;
      for (const input of [slider, number]) Object.assign(input, { max, step });
      slider.value = values[index];
      if (number !== typing) number.value = Number(values[index].toFixed(step < 0.01 ? 3 : step < 1 ? 1 : 0));
      slider.style.setProperty('--track', track(index, max));
    });
  }

  return {
    box,
    set(color) {
      if (formatHex(color) === formatHex(rgb)) return;
      rgb = color;
      readHsv();
      readValues();
      draw();
    },
    focus() { area.focus({ preventScroll: true }); },
    translate(locale) {
      t = locale;
      area.ariaLabel = t.ui.pickerArea;
      hue.ariaLabel = t.channels.hue;
      box.querySelector('.picker-modes').ariaLabel = t.ui.pickerModes;
      draw();
    },
  };
}
