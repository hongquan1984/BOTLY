import { NextResponse } from "next/server";
import { isApiError, requireUser, userRpc } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store, max-age=0, private" };

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;
  try {
    const data = await userRpc("healthclues_read_herb_garden_v1", { p_user_id: auth.id });
    return NextResponse.json({ ok: true, data }, { headers });
  } catch (error) {
    console.error("HealthClues herb garden read failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Khu vườn hiện chưa sẵn sàng." }, { status: 503, headers });
  }
}
