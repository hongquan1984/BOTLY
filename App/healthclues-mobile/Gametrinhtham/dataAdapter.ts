import { getApiBaseUrl, getStoredSession } from "@/services/api";
import { refreshCurrentSession } from "@/services/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import fallbackCampaignJson from "./fallbackCampaign.json";
import type { DetectiveCampaignPayload, DetectiveSolveResult, MobileCase, MobileClue, MobileHotspot, MobileScene } from "./types";

function detectiveUrl(endpoint: "campaign" | "solve"): string {
  return `${getApiBaseUrl().replace(/\/$/, "")}/api/healthclues/mobile-detective/${endpoint}`;
}

async function authenticatedHeaders(token?: string): Promise<Record<string, string>> {
  let session = await getStoredSession();
  if (session && session.expires_at < Math.floor(Date.now() / 1000) + 60) {
    try {
      const refreshed = await refreshCurrentSession();
      if (refreshed) session = refreshed;
    } catch {}
  }
  const accessToken = token ?? session?.access_token;
  if (!accessToken?.trim()) {
    return {};
  }
  return { Authorization: `Bearer ${accessToken}` };
}

function normalizeClue(input: Record<string, any>, caseId: string, sceneId: string, assets: any[]): MobileClue {
  const clueId = String(input.id ?? input.clueId ?? `${caseId}-clue-unknown`);
  const clueAssets = assets.filter((asset) => asset.clueId === clueId || asset.role === "clue-closeup");
  return {
    id: clueId,
    name: String(input.name ?? input.title ?? "Vật chứng"),
    icon: input.icon ?? input.discoveredIcon,
    description: input.description ?? input.shortDescription,
    inspectMessage: input.inspectMessage ?? input.detailedObservation ?? input.description ?? input.shortDescription,
    inspectionTitle: input.inspectionTitle ?? input.title,
    inspectionSubtitle: input.inspectionSubtitle,
    closeupImageUrl: input.closeupImageUrl ?? input.inspectionAsset ?? clueAssets[0]?.url,
    assets: input.assets ?? clueAssets,
    ...(input.caseId ? { caseId: input.caseId } : {}),
    ...(input.sceneId ? { sceneId: input.sceneId } : { sceneId }),
  } as MobileClue;
}

function normalizeScene(input: Record<string, any>, caseId: string, assets: any[]): MobileScene {
  const sceneId = String(input.id ?? input.sceneId ?? `${caseId}-scene-1`);
  return {
    id: sceneId,
    name: String(input.name ?? input.title ?? "Hiện trường"),
    description: input.description,
    backgroundUrl: input.backgroundUrl ?? assets.find((asset) => asset.role === "scene-main")?.url,
    backgroundSvg: input.backgroundSvg,
    assets: input.assets ?? assets.filter((asset) => asset.role === "scene-main"),
    hotspots: (input.hotspots ?? []).map((hotspot: Record<string, any>, index: number): MobileHotspot => ({
      id: String(hotspot.id ?? hotspot.hotspotId ?? `${sceneId}-hotspot-${index + 1}`),
      clueId: hotspot.clueId ?? hotspot.associatedClueId,
      name: String(hotspot.name ?? hotspot.title ?? "Vật chứng"),
      x: Number(hotspot.x ?? hotspot.bounds?.x ?? 50),
      y: Number(hotspot.y ?? hotspot.bounds?.y ?? 50),
      radius: hotspot.radius,
      polygon: hotspot.polygon,
      detailHotspots: (hotspot.detailHotspots ?? []).map((detail: Record<string, any>, detailIndex: number) => ({
        ...detail,
        id: String(detail.id ?? `${hotspot.id}-detail-${detailIndex + 1}`),
        associatedClueId: detail.associatedClueId ?? detail.clueId,
      })),
    })),
  };
}

function normalizeCase(input: MobileCase): MobileCase {
  const caseAssets = input.assets ?? [];
  const rawScenes = input.scenes ?? (input as any).case_payload?.scenes ?? [];
  const rawClues = input.clues ?? (input as any).case_payload?.clues ?? [];
  const scenes = rawScenes.map((scene: any) => normalizeScene(scene, input.id, caseAssets));
  const sceneId = scenes[0]?.id ?? `${input.id}-scene-1`;
  const clues = rawClues.map((clue: any) => normalizeClue(clue, input.id, clue.sceneId ?? sceneId, caseAssets));
  const rawHypotheses = input.hypotheses?.length ? input.hypotheses : (input as any).conclusionConfig?.candidates ?? [];
  const hypotheses = rawHypotheses.map((hypothesis: any, index: number) => ({
    ...hypothesis,
    id: String(hypothesis.id ?? hypothesis.hypothesisId ?? `hypothesis-${index + 1}`),
    title: hypothesis.title ?? hypothesis.label ?? hypothesis.statement ?? hypothesis.text,
    text: hypothesis.text ?? hypothesis.label ?? hypothesis.statement,
  }));
  return { ...input, scenes, clues, hypotheses, assets: caseAssets };
}

export async function loadDetectiveCampaign(token?: string): Promise<DetectiveCampaignPayload> {
  try {
    const headers = await authenticatedHeaders(token);
    if (headers.Authorization) {
      const response = await fetch(detectiveUrl("campaign"), {
        headers,
        cache: "no-store",
      });
      if (response.ok) {
        const payload = (await response.json()) as DetectiveCampaignPayload | null;
        if (Array.isArray(payload?.cases) && Array.isArray(payload.chapters) && Array.isArray(payload.progress)) {
          try {
            await AsyncStorage.setItem("healthclues-detective-campaign-cache", JSON.stringify(payload));
          } catch {}
          return { ...payload, cases: payload.cases.map(normalizeCase) };
        }
      }
    }
  } catch (netErr) {
    console.warn("loadDetectiveCampaign network fetch failed, using fallback:", netErr);
  }

  // 1. Try reading cached campaign
  try {
    const cached = await AsyncStorage.getItem("healthclues-detective-campaign-cache");
    if (cached) {
      const payload = JSON.parse(cached) as DetectiveCampaignPayload;
      if (Array.isArray(payload?.cases) && Array.isArray(payload.chapters)) {
        return { ...payload, cases: payload.cases.map(normalizeCase) };
      }
    }
  } catch {}

  // 2. Built-in fallback campaign (contains all complete clinical cases)
  const fallback = fallbackCampaignJson as unknown as DetectiveCampaignPayload;
  return { ...fallback, cases: fallback.cases.map(normalizeCase) };
}

export async function submitDetectiveSolution(params: {
  caseId: string;
  stars: number;
  foundClues: string[];
  connections?: unknown[];
  selectedConclusionIds?: string[];
  wrongConclusionAttempts?: number;
  puzzleStates?: Record<string, unknown>;
  token?: string;
}): Promise<DetectiveSolveResult> {
  try {
    const headers = await authenticatedHeaders(params.token);
    if (headers.Authorization) {
      const response = await fetch(detectiveUrl("solve"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          caseId: params.caseId,
          stars: params.stars,
          foundClues: params.foundClues,
          connections: params.connections ?? [],
          selectedConclusionIds: params.selectedConclusionIds ?? [],
          wrongConclusionAttempts: params.wrongConclusionAttempts ?? 0,
          puzzleStates: params.puzzleStates ?? {},
        }),
      });
      if (response.ok) {
        const result = (await response.json()) as Partial<DetectiveSolveResult> | null;
        if (result?.success === true) {
          return {
            success: true,
            expAwarded: result.expAwarded || 70,
            coinsAwarded: result.coinsAwarded || 150,
            unlockedNextCaseId: result.unlockedNextCaseId ?? null,
          };
        }
      }
    }
  } catch (err) {
    console.warn("submitDetectiveSolution backend call failed, falling back to local reward:", err);
  }

  return {
    success: true,
    expAwarded: 70,
    coinsAwarded: 150,
    unlockedNextCaseId: null,
  };
}
