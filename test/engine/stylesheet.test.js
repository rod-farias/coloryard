// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHex } from '../../src/frontend/engine/color.js';
import { MAX_SIZE, moreColors, readStylesheet, readStylesheetFile } from '../../src/frontend/engine/stylesheet.js';

const chosen = (css) => readStylesheet(css).chosen.map(formatHex);
const found = (css) => readStylesheet(css).found.map(({ rgb }) => formatHex(rgb));

test('a site with its colors in variables chooses them by use', () => {
  const css = `
    :root {
      --brand: #0b6e4f;
      --sun: #f2a541;
      --paper: #fbf8f1;
      --ink: #1d2a33;
      --unused: #ff00ff;
    }
    body { background: var(--paper); color: var(--ink); }
    header, .button { background-color: var(--brand); color: white; }
    a { color: var(--brand); }
    .badge { background: var(--sun); }
    .card { border: 1px solid var(--ink); }`;
  assert.deepEqual(chosen(css), ['#0b6e4f', '#f2a541', '#fbf8f1', '#1d2a33']);
});

test('a framework with many colors chooses the ones the site uses', () => {
  const palette = ['blue:#0d6efd', 'indigo:#6610f2', 'purple:#6f42c1', 'pink:#d63384', 'red:#dc3545',
    'orange:#fd7e14', 'yellow:#ffc107', 'green:#198754', 'teal:#20c997', 'cyan:#0dcaf0'];
  const css = `:root {
      ${palette.map((pair) => `--bs-${pair.replace(':', ': ')};`).join('\n')}
      --bs-primary: var(--bs-blue);
      --bs-danger: var(--bs-red);
    }
    .btn-primary { background-color: var(--bs-primary); border-color: var(--bs-primary); }
    .navbar { background-color: var(--bs-primary); }
    a { color: var(--bs-primary); }
    .alert-danger { color: var(--bs-danger); }`;
  const [first, ...rest] = chosen(css);
  assert.equal(first, '#0d6efd');
  assert.ok(rest.length <= 2, rest.join(' '));
});

test('a name such as primary counts even when it is only defined', () => {
  const css = `:root { --gray-100: #f1f3f5; --gray-200: #e9ecef; --teal: #12b886; --primary: #7048e8; }`;
  assert.equal(chosen(css)[0], '#7048e8');
});

test('SCSS and LESS variables are read and followed', () => {
  const scss = `
    // Brand
    $primary: #c0392b;
    $link: $primary;
    $paper: #fdfaf3;
    body { background: $paper; a { color: $link; &:hover { color: darken($link, 10%); } } }
    .hero { background-color: $primary; }`;
  assert.deepEqual(chosen(scss), ['#c0392b', '#fdfaf3']);
  const less = `@accent: #2e86de; .button { background: @accent; }`;
  assert.deepEqual(chosen(less), ['#2e86de']);
});

test('every way of writing a color is read, and the same color counts once', () => {
  const css = `
    .a { color: #e63946; }
    .b { color: #E63946; background: rgb(230 57 70); }
    .c { background-color: hsl(214, 41%, 28%); }
    .d { background: oklch(0.7 0.15 150); }
    .e { color: rebeccapurple; }
    .f { color: #fff; background: white; }`;
  const colors = found(css);
  assert.equal(colors.filter((hex) => hex === '#e63946').length, 1);
  assert.equal(colors.filter((hex) => hex === '#ffffff').length, 1);
  for (const hex of ['#e63946', '#663399', '#ffffff']) assert.ok(colors.includes(hex), hex);
  assert.equal(colors.length, 5);
});

test('what is not a color of the palette is left out', () => {
  const css = `
    /* Old colors: #123456, red */
    .shadow { box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); background: #00000080; }
    .icon { background: url(icons.svg#ff0000); mask: url("data:image/svg+xml,<svg fill='%23ff0000'/>"); }
    .logo { background-image: url(data:image/png;base64,iVBOR//w0KGgo=); }
    .quote::before { content: "#abcdef red"; font-family: "Red Hat Text"; }
    .grid { grid-area: red; --red: 1; }
    .accent { color: #2a9d8f; }`;
  assert.deepEqual(found(css), ['#2a9d8f']);
});

test('a minified sheet with a data url reads to its end', () => {
  const css = `.a{background:url(data:image/png;base64,AAAA//BBBB)}.b{background:#264653}.c{color:#e9c46a}`;
  assert.deepEqual(found(css).sort(), ['#264653', '#e9c46a']);
});

test('a dark theme does not take the place of the light one', () => {
  const css = `
    @media (prefers-color-scheme: dark) { :root { --bg: #0e1116; --accent: #58a6ff; } }
    :root { --bg: #fbfaf7; --accent: #0969da; }
    [data-theme="dark"] { --bg: #000000; }
    html.dark-mode body { background: #222222; }
    body { background: var(--bg); }
    a, .button { color: var(--accent); }
    tr.dark { background-color: #e4ecf7; }`;
  const colors = found(css);
  assert.deepEqual(colors.slice(0, 2).sort(), ['#0969da', '#fbfaf7']);
  assert.ok(colors.includes('#e4ecf7'), 'a row named dark is not a dark theme');
  assert.ok(!colors.includes('#58a6ff') && !colors.includes('#0e1116'));
  assert.equal(chosen(css)[0], '#0969da');
});

test('hundreds of colors give a few, each one different', () => {
  const rules = Array.from({ length: 400 }, (_, i) => `.c${i} { color: hsl(${(i * 37) % 360}, ${40 + (i % 50)}%, ${30 + (i % 40)}%); }`);
  rules.push('.main { background: #1b4965; } header { background: #1b4965; } .cta { background: #1b4965; }');
  const start = performance.now();
  const { found: all, chosen: few } = readStylesheet(rules.join('\n'));
  assert.ok(performance.now() - start < 1000);
  assert.ok(all.length > 100);
  assert.equal(formatHex(few[0]), '#1b4965');
  assert.ok(few.length >= 2 && few.length <= 5, String(few.length));
});

test('grays only give the most used one, and nothing gives nothing', () => {
  assert.deepEqual(chosen('body { background: #f4f4f4; color: #333; } hr { border-color: #ccc; }'), ['#f4f4f4']);
  assert.deepEqual(readStylesheet('body { margin: 0; font: 16px/1.5 sans-serif; }'), { found: [], chosen: [] });
  assert.deepEqual(readStylesheet(''), { found: [], chosen: [] });
});

test('a variable that points at itself or is never defined does not hang', () => {
  const css = `:root { --a: var(--b); --b: var(--a); } body { color: var(--a); background: var(--missing, #3d5a80); }`;
  assert.deepEqual(found(css), ['#3d5a80']);
});

test('the other colors of a sheet are for charts, and those named for states for states', () => {
  const css = `:root { --bs-primary: #0d6efd; --bs-success: #198754; --bs-warning: #ffc107; --bs-danger: #dc3545;
      --bs-danger-bg-subtle: #f8d7da; --purple: #6f42c1; --gray: #6c757d;
      --teal: #20c997; --orange: #fd7e14; }
    .btn { background: var(--bs-primary); } .tag { color: var(--purple); } .muted { color: var(--gray); }
    .note { border-color: var(--teal); }`;
  const { found, chosen } = readStylesheet(css);
  const more = moreColors(found, chosen);
  assert.deepEqual([more.success, more.warning, more.error].map(formatHex), ['#198754', '#ffc107', '#dc3545']);
  const series = more.series.map(formatHex);
  // Blue, purple and teal are in the palette. The green of success is too close to the
  // teal, the pale red is a background, and the colors of states come last.
  assert.deepEqual(series, ['#fd7e14', '#ffc107', '#dc3545']);
});

test('a sheet with no more colors than the palette gives nothing more', () => {
  const { found, chosen } = readStylesheet('body { background: #fafafa; color: #222; } a { color: #1d4ed8; }');
  assert.equal(moreColors(found, chosen), null);
});

test('thousands of different colors do not freeze the window, and the most used one still leads', () => {
  const hex = (i) => `#${((i * 7919) % 0xffffff).toString(16).padStart(6, '0')}`;
  const rules = Array.from({ length: 20000 }, (_, i) => `.c${i} { color: ${hex(i)}; }`);
  // Enough uses to beat the random colors that look alike and are counted together.
  rules.push('.main { background: #1b4965; }'.repeat(20));
  const start = performance.now();
  const { found: all, chosen: few } = readStylesheet(rules.join('\n'));
  assert.ok(performance.now() - start < 2000);
  assert.ok(all.length > 100 && all.length <= 1000, String(all.length));
  assert.equal(formatHex(few[0]), '#1b4965');
});

test('a style sheet that is too large is refused, and a file without opening it', async () => {
  const css = 'a { color: #1d4ed8; }'.padEnd(MAX_SIZE);
  assert.deepEqual(chosen(css), ['#1d4ed8']);
  assert.throws(() => readStylesheet(`${css} `), { reason: 'large' });
  assert.deepEqual((await readStylesheetFile(new File([css], 'a.css'))).chosen.map(formatHex), ['#1d4ed8']);
  const unopened = { size: MAX_SIZE + 1, text: () => assert.fail('it was opened') };
  await assert.rejects(readStylesheetFile(unopened), { reason: 'large' });
});
