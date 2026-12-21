// SPDX-License-Identifier: GPL-3.0-or-later
//
// The colors used lately, as HEX codes, the last one first.
const MAX_RECENT = 12;

export const parseRecent = (text) => (text ?? '').split(' ').filter((code) => /^#[0-9a-f]{6}$/.test(code)).slice(0, MAX_RECENT);
export const addRecent = (recent, hex) => [hex, ...recent.filter((other) => other !== hex)].slice(0, MAX_RECENT);
