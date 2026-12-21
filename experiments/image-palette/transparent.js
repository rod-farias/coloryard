// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes a copy of a logo with its background made transparent:
//   node transparent.js logo.gif copy.png
import { existsSync } from 'node:fs';
import { decode, encode } from './images.js';
import { findBackground, removeBackground } from './background.js';

const [from, to] = process.argv.slice(2);
if (existsSync(to)) throw new Error(to + ' already exists');
const image = decode(from), color = findBackground(image);
if (!color) throw new Error('No plain background in ' + from);
encode(removeBackground(image, color), to);
console.log(`${to}: rgb(${color.join(' ')}) is now transparent`);
