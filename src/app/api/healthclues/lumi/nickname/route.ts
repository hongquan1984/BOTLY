import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiError, requireUser, serviceRest } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0, private" };

const nicknameBodySchema = z.object({
  nickname: z.string()
    .transform((s) => s.normalize("NFC").trim().replace(/\s+/g, " "))
    .pipe(z.string().min(1).max(30).regex(/^[\p{L}\p{M}\p{N} _.'’-]+$/u)),
}).strict();

export async function PATCH(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON input." }, { status: 400, headers: noStore });
  }

  const parsed = nicknameBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Tên thân mật phải từ 1 đến 30 ký tự (chữ cái, số, khoảng trắng hoặc dấu gạch nối).",
        errorEn: "Nickname must be 1 to 30 characters (letters, numbers, spaces, or hyphens).",
      },
      { status: 400, headers: noStore }
    );
  }

  const cleanNickname = parsed.data.nickname;

  try {
    const profileRows = await serviceRest<Array<{ profile?: Record<string, unknown> }>>(
      `healthclues_profiles?user_id=eq.${auth.id}&select=profile&limit=1`
    ).catch(() => []);

    const currentProfile = profileRows[0]?.profile ?? {};
    const updatedProfile = {
      ...currentProfile,
      nickname: cleanNickname,
    };

    if (profileRows.length > 0) {
      await serviceRest(`healthclues_profiles?user_id=eq.${auth.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          profile: updatedProfile,
          updated_at: new Date().toISOString(),
        }),
      });
    } else {
      await serviceRest("healthclues_profiles", {
        method: "POST",
        body: JSON.stringify({
          user_id: auth.id,
          profile: updatedProfile,
          updated_at: new Date().toISOString(),
        }),
      });
    }

    return NextResponse.json(
      {
        saved: true,
        displayName: cleanNickname,
      },
      { headers: noStore }
    );
  } catch (error) {
    console.error("Failed to update nickname:", error);
    return NextResponse.json(
      { error: "Could not save nickname. Please try again." },
      { status: 503, headers: noStore }
    );
  }
}
