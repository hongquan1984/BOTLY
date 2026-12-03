import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiError, requireUser, serviceRest } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0, private" };

type LumiChatRecord = {
  id: string;
  cadence_slot: "morning" | "evening" | "snooze";
  local_date: string;
  created_at: string;
};

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  const url = new URL(request.url);
  const localeQuery = url.searchParams.get("locale");
  const localDateQuery = url.searchParams.get("localDate");

  const locale = localeQuery === "en" ? "en" : "vi";
  const localDate = typeof localDateQuery === "string" && /^\d{4}-\d{2}-\d{2}$/.test(localDateQuery)
    ? localDateQuery
    : new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

  // 1. Fetch user's profile for display name / nickname
  const profileRows = await serviceRest<Array<{ profile?: Record<string, unknown> }>>(
    `healthclues_profiles?user_id=eq.${auth.id}&select=profile&limit=1`
  ).catch(() => []);

  const profile = profileRows[0]?.profile ?? {};
  const rawNickname = typeof profile.nickname === "string" ? profile.nickname.trim() : "";
  const displayName = rawNickname.length > 0 ? rawNickname : null;
  const needsNickname = !displayName;

  // 2. Query check-in history to check cadence limits (AC-LUMI-CAD-01, AC-LUMI-CAD-02, AC-LUMI-CAD-03)
  const chats = await serviceRest<LumiChatRecord[]>(
    `healthclues_lumi_chats?user_id=eq.${auth.id}&select=id,cadence_slot,local_date,created_at&order=created_at.desc&limit=20`
  ).catch(() => []);

  // AC-LUMI-CAD-01: Max 2 check-ins per day (morning + evening)
  const completedToday = chats.filter(
    (c) => c.local_date === localDate && (c.cadence_slot === "morning" || c.cadence_slot === "evening")
  );
  if (completedToday.length >= 2) {
    return NextResponse.json(
      {
        shouldPrompt: false,
        reason: "daily_limit_reached",
        needsNickname,
        displayName,
        locale,
      },
      { headers: noStore }
    );
  }

  // AC-LUMI-CAD-02: Minimum 4 hours interval between check-ins
  const lastCompleted = chats.find(
    (c) => c.cadence_slot === "morning" || c.cadence_slot === "evening"
  );
  if (lastCompleted) {
    const elapsedMs = Date.now() - new Date(lastCompleted.created_at).getTime();
    const minIntervalMs = 4 * 60 * 60 * 1000;
    if (elapsedMs < minIntervalMs) {
      return NextResponse.json(
        {
          shouldPrompt: false,
          reason: "min_interval_4h",
          needsNickname,
          displayName,
          locale,
        },
        { headers: noStore }
      );
    }
  }

  // AC-LUMI-CAD-03: Snooze 2 hours if user pressed "Later"
  const lastSnooze = chats.find((c) => c.cadence_slot === "snooze");
  if (lastSnooze) {
    const elapsedMs = Date.now() - new Date(lastSnooze.created_at).getTime();
    const snoozeIntervalMs = 2 * 60 * 60 * 1000;
    if (elapsedMs < snoozeIntervalMs) {
      return NextResponse.json(
        {
          shouldPrompt: false,
          reason: "snoozed_2h",
          needsNickname,
          displayName,
          locale,
        },
        { headers: noStore }
      );
    }
  }

  // Determine cadence slot
  const morningDone = completedToday.some((c) => c.cadence_slot === "morning");
  const currentHourVn = (new Date().getUTCHours() + 7) % 24;
  const slot: "morning" | "evening" = morningDone
    ? "evening"
    : currentHourVn < 14
    ? "morning"
    : "evening";

  // Build story-rich prompt and quick chips tied to Cloud Village & health lore
  const nameGreeting = displayName
    ? (locale === "vi" ? `${displayName} ơi` : `${displayName}`)
    : (locale === "vi" ? "Nhà thám hiểm ơi" : "Adventurer");

  let promptText = "";
  let quickChips: Array<{ id: string; label: string }> = [];

  if (slot === "morning") {
    if (locale === "vi") {
      promptText = `Chào buổi sáng Làng Mây, ${nameGreeting}! Ánh bình minh vừa rọi qua Suối Nguồn rồi. Đêm qua giấc ngủ của bạn thế nào?`;
      quickChips = [
        { id: "chip_sleep_well", label: "Ngủ rất ngon 😴" },
        { id: "chip_sleep_tired", label: "Hơi chập chờn 🥱" },
        { id: "chip_joint_pain", label: "Đau khớp ngón chân ⚡" },
        { id: "chip_wake_night", label: "Bị thức giấc nửa đêm 🌙" },
      ];
    } else {
      promptText = `Good morning in Cloud Village, ${nameGreeting}! Dawn has just touched the Spring of Vitality. How was your rest last night?`;
      quickChips = [
        { id: "chip_sleep_well", label: "Slept deeply 😴" },
        { id: "chip_sleep_tired", label: "Restless sleep 🥱" },
        { id: "chip_joint_pain", label: "Toe joint ache ⚡" },
        { id: "chip_wake_night", label: "Woke mid-night 🌙" },
      ];
    }
  } else {
    if (locale === "vi") {
      promptText = `Hoàng hôn buông xuống Làng Mây rồi, ${nameGreeting}! Lumi ghé thăm bạn đây. Một ngày phiêu lưu vừa qua bạn cảm thấy cơ thể thế nào?`;
      quickChips = [
        { id: "chip_evening_good", label: "Thư thái, dễ chịu 🌿" },
        { id: "chip_evening_tired", label: "Mỏi vai gáy, đuối sức 😮‍💨" },
        { id: "chip_heavy_meal", label: "Bụng ấm ách sau ăn 🍲" },
        { id: "chip_joint_pain", label: "Khớp chân đau nhức ⚡" },
      ];
    } else {
      promptText = `Dusk is falling over Cloud Village, ${nameGreeting}! Lumi hopped by to check in. How has your body felt through today's adventures?`;
      quickChips = [
        { id: "chip_evening_good", label: "Relaxed & peaceful 🌿" },
        { id: "chip_evening_tired", label: "Tense neck & tired 😮‍💨" },
        { id: "chip_heavy_meal", label: "Heavy stomach after dinner 🍲" },
        { id: "chip_joint_pain", label: "Aching joint ⚡" },
      ];
    }
  }

  return NextResponse.json(
    {
      shouldPrompt: true,
      needsNickname,
      displayName,
      cadenceSlot: slot,
      locale,
      promptText,
      quickChips,
    },
    { headers: noStore }
  );
}
