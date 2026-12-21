// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads and writes images with ImageMagick, and Inkscape for SVG files.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const out = fileURLToPath(new URL('./out/', import.meta.url));
mkdirSync(join(out, 'made'), { recursive: true });
export const run = (command, args, input) => execFileSync(command, args, { maxBuffer: 2 ** 30, input, stdio: ['pipe', 'pipe', 'pipe'] });

export function decode(file) {
  let source = file;
  if (/\.svg$/i.test(file)) {
    source = join(out, 'svg-' + basename(file) + '.png');
    run('inkscape', [file, '--export-type=png', '--export-filename=' + source]);
  }
  const pixels = [source + '[0]', '-auto-orient', '-depth', '8'];
  const [width, height] = run('convert', [...pixels, '-format', '%w %h', 'info:']).toString().split(' ').map(Number);
  return { width, height, data: run('convert', [...pixels, 'rgba:-']) };
}

// `options` go before the target, which can be a file or 'png:-' to get the bytes.
export const encode = ({ data, width, height }, target, options = []) =>
  run('convert', ['-size', `${width}x${height}`, '-depth', '8', 'rgba:-', ...options, target], data);
