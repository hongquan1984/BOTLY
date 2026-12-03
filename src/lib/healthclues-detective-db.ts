import { supabaseRequest } from './supabase-server';

type AssetRow = {
  case_id: string;
  role: string;
  clue_id: string | null;
  sort_order: number;
  storage_key: string;
  public_url: string;
  alt_text?: string | null;
  width?: number | null;
  height?: number | null;
  metadata?: Record<string, unknown>;
};

function asset(row: AssetRow) {
  return {
    role: row.role,
    clueId: row.clue_id ?? undefined,
    url: row.public_url,
    storageKey: row.storage_key,
    alt: row.alt_text ?? undefined,
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    sortOrder: row.sort_order,
    metadata: row.metadata ?? {},
  };
}

export async function loadDetectiveCampaignFromDb(authorization: string) {
  const init = { headers: { Authorization: authorization } };
  const [chaptersResponse, casesResponse, assetsResponse] = await Promise.all([
    supabaseRequest('healthclues_detective_chapters?is_published=eq.true&order=chapter_number.asc', init),
    supabaseRequest('healthclues_detective_case_files?publication_status=eq.published&order=chapter_order.asc', init),
    supabaseRequest('healthclues_detective_case_assets?order=case_id.asc,role.asc,sort_order.asc', init),
  ]);
  if (!chaptersResponse.ok || !casesResponse.ok || !assetsResponse.ok) {
    throw new Error('DETECTIVE_DB_CAMPAIGN_UNAVAILABLE');
  }
  const [chapters, rows, assets] = await Promise.all([
    chaptersResponse.json() as Promise<any[]>,
    casesResponse.json() as Promise<any[]>,
    assetsResponse.json() as Promise<AssetRow[]>,
  ]);
  const byCase = new Map<string, ReturnType<typeof asset>[]>();
  for (const row of assets) byCase.set(row.case_id, [...(byCase.get(row.case_id) ?? []), asset(row)]);
  const cases = rows.map((row) => ({
    ...row.case_payload,
    id: row.id,
    chapterId: row.chapter_id,
    chapterOrder: row.chapter_order,
    prerequisiteCaseId: row.prerequisite_case_id,
    title: row.title,
    subtitle: row.subtitle,
    topic: row.topic,
    region: row.region,
    difficulty: row.difficulty,
    assets: byCase.get(row.id) ?? [],
  }));
  return {
    chapters: chapters.map((chapter) => ({ ...chapter, caseIds: cases.filter((item) => item.chapterId === chapter.id).map((item) => item.id) })),
    cases,
    rankTitle: 'Thám tử tập sự',
  };
}

function normalizePuzzleStates(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, options]) =>
    Array.isArray(options) && options.every((option) => typeof option === 'string'),
  ));
}

export async function loadDetectiveProgressFromDb(userId: string, authorization: string) {
  const response = await supabaseRequest(
    `healthclues_detective_player_progress?user_id=eq.${encodeURIComponent(userId)}&select=case_id,status,found_clues,inspected_hotspots,board_connections,stars_awarded,exp_awarded,coins_awarded,selected_conclusion_ids,wrong_conclusion_attempts,puzzle_states&order=updated_at.asc`,
    { headers: { Authorization: authorization } },
  );
  if (!response.ok) throw new Error('DETECTIVE_DB_PROGRESS_UNAVAILABLE');
  const rows = await response.json() as Array<{
    case_id: string;
    status: 'available' | 'in_progress' | 'solved';
    found_clues?: string[] | null;
    inspected_hotspots?: string[] | null;
    stars_awarded?: number | null;
    exp_awarded?: number | null;
    coins_awarded: number | null;
    selected_conclusion_ids: string[];
    wrong_conclusion_attempts: number;
    puzzle_states: unknown;
    board_connections?: { selectedConclusionIds?: unknown; wrongConclusionAttempts?: unknown; puzzleStates?: unknown } | unknown[] | null;
  }>;
  return rows.map((row) => {
    // Legacy writers used an object here. New RPCs write the connections array and explicit columns.
    const saved = row.board_connections && !Array.isArray(row.board_connections) ? row.board_connections : null;
    const legacyConclusions = saved?.selectedConclusionIds;
    const legacyAttempts = saved?.wrongConclusionAttempts;
    const puzzleStates = saved?.puzzleStates ?? row.puzzle_states;
    return {
      caseId: row.case_id,
      status: row.status,
      foundClueIds: row.found_clues ?? [],
      inspectedHotspotIds: row.inspected_hotspots ?? [],
      starsAwarded: row.stars_awarded ?? 0,
      expAwarded: row.exp_awarded ?? 0,
      ...(row.coins_awarded === null ? {} : { coinsAwarded: row.coins_awarded }),
      selectedConclusionIds: Array.isArray(legacyConclusions) && legacyConclusions.every((id) => typeof id === 'string')
        ? legacyConclusions : row.selected_conclusion_ids,
      wrongConclusionAttempts: typeof legacyAttempts === 'number' && Number.isSafeInteger(legacyAttempts) && legacyAttempts >= 0
        ? legacyAttempts : row.wrong_conclusion_attempts,
      puzzleStates: normalizePuzzleStates(puzzleStates),
    };
  });
}
