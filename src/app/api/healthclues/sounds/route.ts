import { NextResponse } from "next/server";
import { scanDynamicSounds } from "@/lib/healthclues-sounds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const tracks = scanDynamicSounds("/api/healthclues/sounds/file");
  return NextResponse.json({ tracks, count: tracks.length }, { headers: { "Cache-Control": "no-store" } });
}
