import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveSafeSoundFile } from "@/lib/healthclues-sounds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};

export async function GET(_req: Request, context: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await context.params;
  const safePath = resolveSafeSoundFile((slug || []).map((s) => decodeURIComponent(s)));
  if (!safePath) {
    return NextResponse.json({ error: "Sound file not found" }, { status: 404 });
  }
  const ext = path.extname(safePath).toLowerCase();
  const buf = fs.readFileSync(safePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Content-Length": String(buf.byteLength),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
