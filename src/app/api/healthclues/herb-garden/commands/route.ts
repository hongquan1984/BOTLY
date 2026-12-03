import { NextResponse } from "next/server";
import { isApiError, requireUser, userRpc } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store, max-age=0, private" };
const commandTypes = new Set(["buy_seed", "plant_seed", "harvest", "craft_tea", "sell_tea"]);

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;
  let body: { commandId?: unknown; expectedRevision?: unknown; type?: unknown; payload?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Lệnh khu vườn không hợp lệ." }, { status: 400, headers });
  }
  if (
    typeof body.commandId !== "string" || !/^[A-Za-z0-9_-]{8,160}$/.test(body.commandId) ||
    typeof body.expectedRevision !== "number" || !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1 ||
    typeof body.type !== "string" || !commandTypes.has(body.type) ||
    !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)
  ) {
    return NextResponse.json({ error: "Lệnh khu vườn không hợp lệ." }, { status: 400, headers });
  }
  try {
    const data = await userRpc("healthclues_execute_herb_garden_command_v1", {
      p_user_id: auth.id,
      p_command_id: body.commandId,
      p_expected_revision: body.expectedRevision,
      p_type: body.type,
      p_payload: body.payload,
    });
    return NextResponse.json({ ok: true, data }, { headers });
  } catch (error) {
    console.error("HealthClues herb garden command failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Thao tác khu vườn chưa được chấp nhận. Hãy tải lại và thử lại." }, { status: 409, headers });
  }
}
