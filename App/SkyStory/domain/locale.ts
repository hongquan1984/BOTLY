export type Localized = { locale: string };
export type TimelineTrack = Localized & { timelineRevision: number };

function normalizeLocale(locale: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(locale)[0];
  } catch {
    return undefined;
  }
}

function requestedLocales(locale: string): string[] {
  const canonical = normalizeLocale(locale);
  return canonical ? [...new Set([canonical, canonical.split('-')[0]])] : [];
}

function findLocale<T extends Localized>(values: readonly T[], locales: readonly string[]): T | undefined {
  for (const locale of locales) {
    const value = values.find((item) => normalizeLocale(item.locale) === locale);
    if (value) return value;
  }
}

export function resolveMetadata<T extends Localized>(locale: string, translations: readonly T[]): T | undefined {
  return findLocale(translations, [...new Set([...requestedLocales(locale), 'en', 'vi'])]);
}

export function resolveAudio<Default, Variant extends TimelineTrack>(
  locale: string,
  timelineRevision: number,
  original: Default,
  variants: readonly Variant[],
): { kind: 'dub'; value: Variant } | { kind: 'original'; value: Default } {
  const dub = findLocale(variants.filter((track) => track.timelineRevision === timelineRevision), requestedLocales(locale));
  return dub ? { kind: 'dub', value: dub } : { kind: 'original', value: original };
}

export function resolveSubtitle<T extends TimelineTrack>(
  locale: string,
  timelineRevision: number,
  tracks: readonly T[],
  choice: 'auto' | 'off' | { locale: string } = 'auto',
): T | undefined {
  if (choice === 'off') return undefined;
  const matchingTimeline = tracks.filter((track) => track.timelineRevision === timelineRevision);
  if (choice === 'auto') return resolveMetadata(locale, matchingTimeline);
  const selectedLocale = normalizeLocale(choice.locale);
  return selectedLocale ? findLocale(matchingTimeline, [selectedLocale]) : undefined;
}
