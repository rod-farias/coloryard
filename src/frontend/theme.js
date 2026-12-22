// SPDX-License-Identifier: GPL-3.0-or-later
//
// Light, dark or that of the system. The styles follow `color-scheme` through light-dark().
const THEMES = ['system', 'light', 'dark'];

export function getTheme() {
  const theme = localStorage.getItem('theme');
  return THEMES.includes(theme) ? theme : 'system';
}
export function applyTheme(theme = getTheme()) {
  localStorage.setItem('theme', theme);
  document.documentElement.style.colorScheme = theme === 'system' ? '' : theme;
}
