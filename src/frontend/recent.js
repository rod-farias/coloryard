// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors used, as HEX codes, the last one first. All are kept; the app shows the
// first ones and the rest in a window of their own.
const KEY = 'recentColors';
export const SHOWN_RECENT = 12;

export const parseRecent = (text) => (text ?? '').split(' ').filter((code) => /^#[0-9a-f]{6}$/.test(code));
export const addRecent = (recent, hex) => [hex, ...recent.filter((other) => other !== hex)];

export const readRecent = () => parseRecent(localStorage.getItem(KEY));
export const writeRecent = (recent) => localStorage.setItem(KEY, recent.join(' '));
export const rememberColor = (hex) => writeRecent(addRecent(readRecent(), hex));
