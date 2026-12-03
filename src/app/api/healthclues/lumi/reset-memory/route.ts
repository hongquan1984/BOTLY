import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiError, requireUser, serviceRest } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0, private" };

const resetBodySchema = z
  .object({
    requestId: z.string().uuid(),
    confirm: z.literal(true),
  })
  .strict();

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON format." }, { status: 400, headers: noStore });
  }

  const parsed = resetBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reset memory request. confirm: true is required." },
      { status: 400, headers: noStore }
    );
  }

  try {
    // Delete all player knowledge for this user (AC-LUMI-RST-01)
    await serviceRest(`healthclues_player_knowledge?user_id=eq.${auth.id}`, {
      method: "DELETE",
    }).catch((err) => {
      console.warn("Could not delete player knowledge:", err);
    });

    // Delete all lumi chats for this user
    await serviceRest(`healthclues_lumi_chats?user_id=eq.${auth.id}`, {
      method: "DELETE",
    }).catch((err) => {
      console.warn("Could not delete lumi chats:", err);
    });

    return NextResponse.json(
      {
        reset: true,
        deletedKnowledgeCount: 0,
        deletedChatCount: 0,
      },
      { headers: noStore }
    );
  } catch (error) {
    console.error("Failed to reset Lumi memory:", error);
    return NextResponse.json(
      { error: "Could not reset Lumi memory. Please try again." },
      { status: 503, headers: noStore }
    );
  }
}
