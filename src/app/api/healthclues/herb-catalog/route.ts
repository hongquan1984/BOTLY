import { NextResponse } from "next/server";
import { supabaseRequest } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0, private" };
const catalogVersion = "healthclues-herb-catalog-v1";

type HerbRow = {
  herb_id: string;
  seed_id: string;
  display_name_vi: string;
  scientific_name: string;
  habitat_vi: string;
  traditional_uses_vi: string;
  active_compounds_vi: string;
  knowledge_summary_vi: string;
  safety_copy_vi: string;
  source_label: string;
  citation_url: string;
  review_state: "approved" | "needs_review" | "archived";
  reviewed_at: string | null;
  rarity: "common" | "uncommon" | "rare" | "epic";
  growth_seconds: number;
  leaves_per_harvest: number;
  leaves_per_tea: number;
  gameplay_tags: string[];
  unlock_type: "starter" | "check_in" | "quest" | "discovery" | "coin_purchase";
  required_content_id: string | null;
  coin_price: number;
  tea_sell_price_coins: number;
  sort_order: number;
};

function toCatalog(rows: HerbRow[]) {
  const herbs = rows.map((row) => ({
    herbId: row.herb_id,
    seedId: row.seed_id,
    displayName: row.display_name_vi,
    rarity: row.rarity,
    growthSeconds: row.growth_seconds,
    leavesPerHarvest: row.leaves_per_harvest,
    leavesPerTea: row.leaves_per_tea,
    gameplayTags: row.gameplay_tags,
    unlock: {
      type: row.unlock_type,
      ...(row.required_content_id ? { requiredContentId: row.required_content_id } : {}),
      ...(row.coin_price > 0 ? { coinPrice: row.coin_price } : {}),
    },
    knowledgeEntryId: `knowledge-${row.herb_id}`,
  }));

  const teas = rows.map((row) => ({
    teaId: `tea_${row.herb_id}`,
    herbId: row.herb_id,
    displayName: `Trà ${row.display_name_vi}`,
    leavesRequired: row.leaves_per_tea,
    sellPriceCoins: row.tea_sell_price_coins,
    gameplayTags: row.gameplay_tags,
    knowledgeEntryId: `knowledge-${row.herb_id}`,
  }));

  const knowledge = rows.map((row) => ({
    knowledgeEntryId: `knowledge-${row.herb_id}`,
    title: row.display_name_vi,
    scientificName: row.scientific_name,
    habitat: row.habitat_vi,
    traditionalUses: row.traditional_uses_vi,
    activeCompounds: row.active_compounds_vi,
    summary: row.knowledge_summary_vi,
    safetyCopy: row.safety_copy_vi,
    sourceLabel: row.source_label,
    citationUrl: row.citation_url,
    reviewedAt: row.reviewed_at ?? "",
    reviewState: row.review_state,
  }));

  return {
    catalogVersion,
    generatedAtServer: new Date().toISOString(),
    catalogCount: rows.length,
    isPartial: false,
    herbs,
    teas,
    knowledge,
  };
}

export async function GET() {
  try {
    const fields = [
      "herb_id", "seed_id", "display_name_vi", "scientific_name", "habitat_vi", "traditional_uses_vi",
      "active_compounds_vi", "knowledge_summary_vi", "safety_copy_vi", "source_label", "citation_url",
      "review_state", "reviewed_at", "rarity", "growth_seconds", "leaves_per_harvest", "leaves_per_tea",
      "gameplay_tags", "unlock_type", "required_content_id", "coin_price", "tea_sell_price_coins", "sort_order",
    ].join(",");
    const response = await supabaseRequest(
      `healthclues_herb_catalog?published=eq.true&review_state=eq.approved&select=${encodeURIComponent(fields)}&order=sort_order.asc,herb_id.asc`,
    );
    if (!response.ok) {
      console.error("HealthClues herb catalog query failed", response.status);
      return NextResponse.json({ error: "Herb catalog is temporarily unavailable." }, { status: 503, headers: noStore });
    }
    const rows = await response.json() as HerbRow[];
    return NextResponse.json({ ok: true, data: toCatalog(rows) }, { headers: noStore });
  } catch (error) {
    console.error("HealthClues herb catalog unavailable", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Herb catalog is temporarily unavailable." }, { status: 503, headers: noStore });
  }
}
