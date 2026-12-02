// Translations (F-150..F-154). To add a language: create xx.json with the same
// keys as en.json and add it to LANGUAGES below. Missing keys fall back to English.

import { useCallback } from 'react';
import en from './en.json';
import id from './id.json';
import { useStore, getState } from '../scene/store.js';

export const LANGUAGES = {
  en: { label: 'English', strings: en, locale: 'en-GB' },
  id: { label: 'Bahasa Indonesia', strings: id, locale: 'id-ID' },
};

function lookup(strings, key) {
  let node = strings;
  for (const part of key.split('.')) {
    if (node == null) return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function translate(lang, key, vars) {
  let s = lookup(LANGUAGES[lang]?.strings, key) ?? lookup(en, key) ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return s;
}

/** Translate outside React (uses the current language). */
export function t(key, vars) {
  return translate(getState().lang, key, vars);
}

export function localeOf(lang) {
  return LANGUAGES[lang]?.locale || 'en-US';
}

/** React hook: returns a t() bound to the current language. */
export function useT() {
  const lang = useStore((s) => s.lang);
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}
