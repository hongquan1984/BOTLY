import {en} from './en.ts';
import {vi} from './vi.ts';

export type SkyLocaleStrings = {[key in keyof typeof vi]: string};

const dictionaries: Record<string, SkyLocaleStrings> = {en, vi};

function localeChain(locale: string): string[] {
  const normalized = locale.trim().replace('_', '-').toLowerCase();
  if (!normalized) return ['en'];
  const base = normalized.split('-')[0];
  return [...new Set([normalized, base, 'en', 'vi'])];
}

export function skyStrings(locale: string): SkyLocaleStrings {
  for (const candidate of localeChain(locale)) {
    if (dictionaries[candidate]) return dictionaries[candidate];
  }
  return en;
}

export {en, vi};
