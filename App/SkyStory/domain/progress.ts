export type ChapterIdentity = Readonly<{ storyId: string; chapterId: string }>;
export type ChapterTimeline = ChapterIdentity & Readonly<{ timelineRevision: number; durationMs: number }>;
export type Progress = ChapterIdentity & Readonly<{
  timelineRevision: number;
  positionMs: number;
  furthestMs: number;
  completedAt: string | null;
  revision: number;
  lastWriteId: string | null;
  updatedAt: string | null;
}>;

export type ProgressEvent = 'checkpoint' | 'seek' | 'pause' | 'exit' | 'background' | 'ended';
export type ProgressWrite = Readonly<{
  timelineRevision: number;
  positionMs: number;
  event: ProgressEvent;
  baseRevision: number;
  writeId: string;
}>;

type WriteResult =
  | { kind: 'saved' | 'duplicate' | 'revision-conflict'; progress: Progress }
  | { kind: 'timeline-conflict' | 'invalid-write' };

function sameChapter(a: ChapterIdentity, b: ChapterIdentity): boolean {
  return a.storyId === b.storyId && a.chapterId === b.chapterId;
}

export function initialProgress(chapter: ChapterTimeline): Progress {
  return {
    storyId: chapter.storyId,
    chapterId: chapter.chapterId,
    timelineRevision: chapter.timelineRevision,
    positionMs: 0,
    furthestMs: 0,
    completedAt: null,
    updatedAt: null,
    revision: 0,
    lastWriteId: null,
  };
}

export function boundSeek(positionMs: number, durationMs: number): number | undefined {
  if (!Number.isFinite(positionMs) || !Number.isSafeInteger(durationMs) || durationMs <= 0) return undefined;
  return Math.round(Math.min(durationMs, Math.max(0, positionMs)));
}

const events = new Set<ProgressEvent>(['checkpoint', 'seek', 'pause', 'exit', 'background', 'ended']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Called on the persisted snapshot within the repository's atomic compare-and-set.
// The repository supplies only owner- and ticket-authorized active chapter data.
export function applyProgressWrite(
  chapter: ChapterTimeline,
  current: Progress,
  write: ProgressWrite,
  serverTime: string,
): WriteResult {
  if (!sameChapter(chapter, current) || chapter.timelineRevision !== current.timelineRevision ||
      chapter.timelineRevision !== write.timelineRevision) return { kind: 'timeline-conflict' };
  const { positionMs, event, baseRevision } = write;
  if (!events.has(event) || !Number.isSafeInteger(positionMs) ||
      boundSeek(positionMs, chapter.durationMs) !== positionMs || !uuid.test(write.writeId) ||
      !Number.isSafeInteger(baseRevision) || baseRevision < 0) return { kind: 'invalid-write' };
  const writeId = write.writeId.toLowerCase();
  if (writeId === current.lastWriteId) return { kind: 'duplicate', progress: current };
  if (baseRevision !== current.revision) return { kind: 'revision-conflict', progress: current };

  const ended = event === 'ended';
  const endToleranceMs = Math.min(2_000, Math.floor(chapter.durationMs * 0.05));
  if (ended && positionMs < chapter.durationMs - endToleranceMs) return { kind: 'invalid-write' };
  const savedPosition = ended ? chapter.durationMs : positionMs;
  return {
    kind: 'saved',
    progress: {
      ...current,
      positionMs: savedPosition,
      furthestMs: Math.max(current.furthestMs, savedPosition),
      completedAt: current.completedAt ?? (ended ? serverTime : null),
      revision: current.revision + 1,
      lastWriteId: writeId,
      updatedAt: serverTime,
    },
  };
}

export type PlaybackSession = ChapterIdentity & Readonly<{ timelineRevision: number; sessionId: string }>;

export function isCurrentPlayback(active: PlaybackSession | null, event: PlaybackSession): boolean {
  return active !== null && sameChapter(active, event) && active.timelineRevision === event.timelineRevision &&
    active.sessionId === event.sessionId;
}

export type ApprovedTimelineMapping = ChapterIdentity & Readonly<{
  fromTimelineRevision: number;
  toTimelineRevision: number;
  anchors: ReadonlyArray<Readonly<{ fromMs: number; toMs: number }>>;
}>;

function mapPosition(positionMs: number, target: ChapterTimeline, mapping: ApprovedTimelineMapping): number | undefined {
  const { anchors } = mapping;
  if (anchors.length < 2 || anchors[0].fromMs !== 0 || anchors[0].toMs !== 0 ||
      anchors[anchors.length - 1].toMs !== target.durationMs) return undefined;
  for (let i = 1; i < anchors.length; i++) {
    const { fromMs, toMs } = anchors[i];
    if (!Number.isSafeInteger(fromMs) || !Number.isSafeInteger(toMs) ||
        fromMs <= anchors[i - 1].fromMs || toMs <= anchors[i - 1].toMs) return undefined;
  }
  const index = anchors.findIndex(({ fromMs }, i) => i > 0 && positionMs <= fromMs);
  if (index === -1) return undefined;
  const lower = anchors[index - 1];
  const upper = anchors[index];
  const fraction = (positionMs - lower.fromMs) / (upper.fromMs - lower.fromMs);
  return boundSeek(lower.toMs + fraction * (upper.toMs - lower.toMs), target.durationMs);
}

export type ResumePlan = { positionMs: number; completed: boolean } & (
  { kind: 'start' | 'resume' | 'replay' | 'mapped-resume' } |
  { kind: 'confirm-timeline-reset'; previousTimelineRevision: number }
);

// History is owner-scoped. An optional mapping is catalog-approved data, never a client input.
export function resolveResume(
  chapter: ChapterTimeline,
  history: readonly Progress[],
  mappings: readonly ApprovedTimelineMapping[] = [],
): ResumePlan {
  const records = history.filter((item) => sameChapter(chapter, item));
  if (records.some(({ completedAt }) => completedAt !== null)) return { kind: 'replay', positionMs: 0, completed: true };
  const current = records.find((item) => item.timelineRevision === chapter.timelineRevision);
  if (current && current.revision > 0) {
    const positionMs = boundSeek(current.positionMs, chapter.durationMs) ?? 0;
    return { kind: positionMs > 0 ? 'resume' : 'start', positionMs, completed: false };
  }
  const previous = records.filter(({ positionMs }) => positionMs > 0).sort((a, b) =>
    Date.parse(b.updatedAt ?? '') - Date.parse(a.updatedAt ?? '') || b.timelineRevision - a.timelineRevision,
  )[0];
  if (!previous) return { kind: 'start', positionMs: 0, completed: false };
  const mapping = mappings.find((item) => sameChapter(chapter, item) &&
    item.fromTimelineRevision === previous.timelineRevision && item.toTimelineRevision === chapter.timelineRevision);
  const mapped = mapping && mapPosition(previous.positionMs, chapter, mapping);
  if (mapped !== undefined) return { kind: 'mapped-resume', positionMs: mapped, completed: false };
  return { kind: 'confirm-timeline-reset', positionMs: 0, completed: false, previousTimelineRevision: previous.timelineRevision };
}

type ChapterChoice = ChapterTimeline & Readonly<{ ordinal: number; available: boolean }>;

export function selectResumeChapter<T extends ChapterChoice>(
  storyId: string,
  chapters: readonly T[],
  history: readonly Progress[],
): T | undefined {
  const available = chapters.filter((chapter) => chapter.storyId === storyId && chapter.available)
    .sort((a, b) => a.ordinal - b.ordinal);
  const choices = available.map((chapter) => ({ chapter, plan: resolveResume(chapter, history) }));
  const inProgress = choices.filter(({ plan }) => plan.kind === 'resume' || plan.kind === 'confirm-timeline-reset');
  const lastCheckpointTime = ({ chapter, plan }: typeof inProgress[number]): number => {
    const timeline = plan.kind === 'confirm-timeline-reset' ? plan.previousTimelineRevision : chapter.timelineRevision;
    const row = history.find((record) => sameChapter(chapter, record) && record.timelineRevision === timeline);
    return Date.parse(row?.updatedAt ?? '') || 0;
  };
  return inProgress.sort((a, b) => lastCheckpointTime(b) - lastCheckpointTime(a))[0]?.chapter ??
    choices.find(({ plan }) => !plan.completed)?.chapter ?? available[0];
}
