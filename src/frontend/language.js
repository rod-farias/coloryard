// SPDX-License-Identifier: GPL-3.0-or-later
import en from './locales/en.js';
import es from './locales/es.js';

const LOCALES = { en, es };

// The language chosen in the app or, failing that, the one of the system.
export function getLanguage() {
  const code = localStorage.getItem('language') ?? navigator.language.slice(0, 2);
  return LOCALES[code] ? code : 'en';
}
export const saveLanguage = (code) => localStorage.setItem('language', code);
export const getLocale = () => LOCALES[getLanguage()];
