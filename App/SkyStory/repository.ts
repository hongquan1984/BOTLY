export type Media = { url: string; expiresAt: string; alt?: string };
export type Story = { storyId: string; slug: string; releaseId: string; title: string; summary: string; narratorCredit: string; contentLocale: string; chapterCount: number; cover?: Media };
export type Chapter = { chapterId: string; title: string; summary: string; ordinal: number; durationMs: number; contentLocale: string; timelineRevision: number; poster?: Media };
export type Track = Media & { locale: string; format: string };
export type Playback = { timelineRevision: number; durationMs: number; video: Media & { audioLocale: string }; audioTracks: { locale: string }[]; subtitles: Track[]; poster?: Media; progressTicket: string };
export type Progress = { timelineRevision: number; positionMs: number; revision: number; completedAt?: string };
export type Preferences = { welcomeVersion: number; welcomeVersionSeen: number; revision: number };
export type Transport = <T>(path: string, options?: RequestInit) => Promise<T>;

export function mediaUrl(asset?: Media) {
  const value = asset?.url?.trim();
  if (!value) return undefined;
  if (value.startsWith('https://')) return value;

  // The 8081 browser preview serves local, non-production media over HTTP.
  // Keep insecure remote URLs rejected; only same-origin preview paths and
  // loopback hosts are allowed here. Production playback still requires HTTPS.
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const localHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    if (localHost && (value.startsWith('/') || value.startsWith('http://localhost') || value.startsWith('http://127.0.0.1'))) {
      return value;
    }
  }
  return undefined;
}
export const positionFor = (progress: Progress, playback: Playback) =>
  progress.timelineRevision === playback.timelineRevision && !progress.completedAt ? Math.min(playback.durationMs, Math.max(0, progress.positionMs)) : 0;
export function createRepository(send: Transport, locale: string) {
  const query = '?locale=' + encodeURIComponent(locale);
  const root = '/api/healthclues/skystory/v1';
  const chapter = (id: string) => root + '/chapters/' + encodeURIComponent(id);
  const write = (method: string, data: object) => ({ method, body: JSON.stringify(data) });
  return {
    catalog: (cursor?: string) => send<{items: Story[]; nextCursor?: string}>(root + '/catalog' + query + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')),
    story: (slug: string) => send<{story: Story; chapters: Chapter[]}>(root + '/stories/' + encodeURIComponent(slug) + query),
    playback: (id: string, releaseId: string, preferredAudioLocale?: string) => send<Playback>(chapter(id) + '/playback', write('POST', {releaseId, locale, preferredAudioLocale})),
    progress: (id: string) => send<Progress>(chapter(id) + '/progress'),
    save: (id: string, data: {timelineRevision: number; positionMs: number; event: string; baseRevision: number; writeId: string; progressTicket: string}) => send<Progress>(chapter(id) + '/progress', write('PUT', data)),
    preferences: () => send<Preferences>(root + '/me/preferences'),
    seen: (prefs: Preferences) => send<Preferences>(root + '/me/preferences', write('PATCH', {baseRevision: prefs.revision, welcomeVersionSeen: prefs.welcomeVersion})),
  };
}

export function parseCaptions(text: string) {
  const seconds = (timestamp: string) => timestamp.replace(',', '.').split(':').reduce((value, part) => value * 60 + Number(part), 0) * 1000;
  return text.replace(/\r/g, '').split(/\n\s*\n/).flatMap(block => {
    const lines = block.split('\n');
    const index = lines.findIndex(line => line.includes('-->'));
    if (index < 0) return [];
    const [from, to] = lines[index].split('-->').map(value => value.trim().split(/\s+/)[0]);
    const start = seconds(from), end = seconds(to);
    return Number.isFinite(start) && end > start ? [{start, end, text: lines.slice(index + 1).join('\n').replace(/<[^>]*>/g, '')}] : [];
  });
}
