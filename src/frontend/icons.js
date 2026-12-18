// SPDX-License-Identifier: GPL-3.0-or-later
const EYEDROPPER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 20l1-4 8.5-8.5 3 3L8 19z"/><path d="M11.5 5.5l7 7"/><path d="M14.5 8.5l3-3.5a2.1 2.1 0 0 1 3 3l-3.5 3z" fill="currentColor"/></svg>';

export const drawEyedropper = (button) => { button.innerHTML = EYEDROPPER; };
