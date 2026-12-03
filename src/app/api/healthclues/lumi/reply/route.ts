import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiError, requireUser, serviceRest } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0, private" };

const replyBodySchema = z
  .object({
    requestId: z.string().uuid(),
    cadenceSlot: z.enum(["morning", "evening", "snooze"]),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    locale: z.enum(["vi", "en"]),
    replySource: z.enum(["chip", "free_text", "hybrid", "snooze"]),
    chipId: z.string().max(64).optional(),
    text: z.string().trim().max(140).optional(),
  })
  .strict();

export type MobileWellnessGoal = {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  category: "hydration" | "nutrition" | "fitness" | "zen" | "sleep";
  targetDays: number;
  targetValue: number;
  unit: string;
  unitEn: string;
  iconKey: string;
  suggestedReason?: string;
  suggestedReasonEn?: string;
};

type ExtractedFact = {
  category: "baseline_safety" | "active_conditions" | "lifestyle_patterns" | "recent_signals";
  factKey: string;
  factValue: Record<string, unknown>;
  source: "onboarding" | "lumi_chat" | "safety_guard";
  confidence: number;
  expiresAt: string | null;
};

const URGENT_KEYWORDS = [
  "đau ngực",
  "đau thắt ngực",
  "khó thở",
  "ngất xỉu",
  "nôn ra máu",
  "liệt",
  "co giật",
  "cấp cứu",
  "đột quỵ",
  "chest pain",
  "shortness of breath",
  "difficulty breathing",
  "fainting",
  "vomiting blood",
  "paralysis",
  "seizure",
  "emergency",
  "stroke",
];

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON format." }, { status: 400, headers: noStore });
  }

  const parsed = replyBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reply request.", details: parsed.error.issues },
      { status: 400, headers: noStore }
    );
  }

  const data = parsed.data;

  // 1. Idempotency check: (user_id, request_id) (AC-LUMI-IDEM-01)
  const existingRows = await serviceRest<
    Array<{
      id: string;
      request_id: string;
      safety_flag: "none" | "allergy_filtered" | "urgent_red_flag";
      lumi_response_text: string;
      suggested_goal: MobileWellnessGoal | null;
      extracted_fact_keys: string[];
    }>
  >(
    `healthclues_lumi_chats?user_id=eq.${auth.id}&request_id=eq.${data.requestId}&select=id,request_id,safety_flag,lumi_response_text,suggested_goal,extracted_fact_keys&limit=1`
  ).catch(() => []);

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    return NextResponse.json(
      {
        requestId: existing.request_id,
        recorded: true,
        safetyFlag: existing.safety_flag,
        lumiMessage: existing.lumi_response_text,
        extractedCount: existing.extracted_fact_keys?.length ?? 0,
        suggestedGoal: existing.suggested_goal ?? null,
      },
      { headers: noStore }
    );
  }

  // 2. Handle Snooze action (AC-LUMI-CAD-03)
  if (data.cadenceSlot === "snooze") {
    const snoozeMsg =
      data.locale === "vi"
        ? "Lumi sẽ ghé thăm bạn sau nhé! Chúc bạn một ngày tốt lành ở Làng Mây."
        : "Lumi will check back with you later! Have a wonderful time in Cloud Village.";

    await serviceRest("healthclues_lumi_chats", {
      method: "POST",
      body: JSON.stringify({
        user_id: auth.id,
        request_id: data.requestId,
        cadence_slot: "snooze",
        local_date: data.localDate,
        locale: data.locale,
        prompt_text: "snooze",
        user_reply_text: null,
        reply_source: "snooze",
        lumi_response_text: snoozeMsg,
        safety_flag: "none",
        suggested_goal: null,
        extracted_fact_keys: [],
      }),
    });

    return NextResponse.json(
      {
        requestId: data.requestId,
        recorded: true,
        safetyFlag: "none",
        lumiMessage: snoozeMsg,
        extractedCount: 0,
        suggestedGoal: null,
      },
      { headers: noStore }
    );
  }

  // 3. Fetch user's nickname for personal addressing
  const profileRows = await serviceRest<Array<{ profile?: Record<string, unknown> }>>(
    `healthclues_profiles?user_id=eq.${auth.id}&select=profile&limit=1`
  ).catch(() => []);

  const nickname =
    typeof profileRows[0]?.profile?.nickname === "string"
      ? profileRows[0].profile.nickname.trim()
      : "";
  const nameGreeting = nickname || (data.locale === "vi" ? "bạn" : "adventurer");

  // 4. Urgent Red-Flag Hard Guard (AC-LUMI-SAF-01)
  const combinedText = `${data.chipId ?? ""} ${data.text ?? ""}`.toLowerCase();
  const isUrgent = URGENT_KEYWORDS.some((kw) => combinedText.includes(kw));

  if (isUrgent) {
    const urgentMessage =
      data.locale === "vi"
        ? `⚠️ ${nameGreeting} ơi, đây là dấu hiệu cần được chăm sóc y tế khẩn cấp. Bạn hãy liên hệ ngay cơ sở y tế hoặc người thân gần nhất để được hỗ trợ kịp thời nhé!`
        : `⚠️ ${nameGreeting}, this may be a sign requiring urgent medical care. Please contact the nearest healthcare facility or a loved one immediately!`;

    await serviceRest("healthclues_lumi_chats", {
      method: "POST",
      body: JSON.stringify({
        user_id: auth.id,
        request_id: data.requestId,
        cadence_slot: data.cadenceSlot,
        local_date: data.localDate,
        locale: data.locale,
        prompt_text: "urgent_safety_check",
        user_reply_text: data.text ?? data.chipId ?? "",
        reply_source: data.replySource,
        lumi_response_text: urgentMessage,
        safety_flag: "urgent_red_flag",
        suggested_goal: null,
        extracted_fact_keys: [],
      }),
    });

    return NextResponse.json(
      {
        requestId: data.requestId,
        recorded: true,
        safetyFlag: "urgent_red_flag",
        lumiMessage: urgentMessage,
        extractedCount: 0,
        suggestedGoal: null,
      },
      { headers: noStore }
    );
  }

  // 5. Rule & Semantic Extractor into 4 buckets (AC-LUMI-MEM-01, AC-LUMI-MEM-02, AC-LUMI-MEM-03)
  const factsToUpsert: ExtractedFact[] = [];
  let suggestedGoal: MobileWellnessGoal | null = null;
  let lumiMessage = "";

  const isJointOrGout =
    data.chipId === "chip_joint_pain" ||
    combinedText.includes("gout") ||
    combinedText.includes("gút") ||
    combinedText.includes("ngón chân") ||
    combinedText.includes("đau khớp") ||
    combinedText.includes("nhức khớp") ||
    combinedText.includes("khớp chân") ||
    combinedText.includes("bia") ||
    combinedText.includes("rượu") ||
    combinedText.includes("joint") ||
    combinedText.includes("toe") ||
    combinedText.includes("beer") ||
    combinedText.includes("uric");

  const isSleepIssue =
    data.chipId === "chip_sleep_tired" ||
    data.chipId === "chip_wake_night" ||
    combinedText.includes("mất ngủ") ||
    combinedText.includes("chập chờn") ||
    combinedText.includes("khó ngủ") ||
    combinedText.includes("thức giấc") ||
    combinedText.includes("stress") ||
    combinedText.includes("căng thẳng") ||
    combinedText.includes("insomnia") ||
    combinedText.includes("restless") ||
    combinedText.includes("cant sleep");

  const isFatigueOrDigestive =
    data.chipId === "chip_evening_tired" ||
    data.chipId === "chip_heavy_meal" ||
    combinedText.includes("đuối") ||
    combinedText.includes("mỏi") ||
    combinedText.includes("mệt") ||
    combinedText.includes("bụng") ||
    combinedText.includes("ấm ách") ||
    combinedText.includes("tiêu hóa") ||
    combinedText.includes("đầy hơi") ||
    combinedText.includes("tired") ||
    combinedText.includes("stomach") ||
    combinedText.includes("bloated");

  const nowIso = new Date().toISOString();
  // TTL: 72 hours for recent_signals (AC-LUMI-MEM-02)
  const ttl72h = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
  // TTL: 30 days for lifestyle_patterns
  const ttl30d = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

  if (isJointOrGout) {
    factsToUpsert.push({
      category: "active_conditions",
      factKey: "suspected_gout_or_joint_pain",
      factValue: { condition: "joint_pain_gout_risk", active: true, recordedAt: nowIso },
      source: "lumi_chat",
      confidence: 0.9,
      expiresAt: null,
    });
    factsToUpsert.push({
      category: "recent_signals",
      factKey: "acute_joint_flare",
      factValue: { flare: true, reportedAt: nowIso },
      source: "lumi_chat",
      confidence: 0.85,
      expiresAt: ttl72h,
    });

    suggestedGoal = {
      id: "goal-lumi-hydration-alkaline",
      title: "Uống 2.5L nước ấm chia đều trong ngày",
      titleEn: "Drink 2.5L warm water spaced through the day",
      description: "Giúp hòa tan và hỗ trợ thận đào thải bớt acid uric ra khỏi cơ thể.",
      descriptionEn: "Helps dissolve and support kidneys in flushing out excess uric acid.",
      category: "hydration",
      targetDays: 7,
      targetValue: 2500,
      unit: "ml",
      unitEn: "ml",
      iconKey: "water",
      suggestedReason: "Hỗ trợ khớp ngón chân sau tín hiệu nhức mỏi",
      suggestedReasonEn: "Supports your toe joint after reported discomfort",
    };

    lumiMessage =
      data.locale === "vi"
        ? `Cảm ơn ${nameGreeting} đã chia sẻ cùng Lumi! Khớp chân đau nhức sau chầu bia là tín hiệu acid uric đang tích tụ đấy. Ở Làng Mây, các tiên thảo khuyên uống nhiều nước ấm chia đều trong ngày để hòa tan và hỗ trợ thận đào thải bớt acid uric.`
        : `Thank you for sharing with Lumi, ${nameGreeting}! An aching toe joint after drinks is a clear signal of uric acid buildup. In Cloud Village, the herbalists recommend drinking plenty of warm water through the day to help flush out excess uric acid.`;
  } else if (isSleepIssue) {
    factsToUpsert.push({
      category: "active_conditions",
      factKey: "sleep_quality_concern",
      factValue: { concern: "insomnia", severity: "moderate", recordedAt: nowIso },
      source: "lumi_chat",
      confidence: 0.85,
      expiresAt: null,
    });
    factsToUpsert.push({
      category: "recent_signals",
      factKey: "restless_sleep",
      factValue: { date: data.localDate, recordedAt: nowIso },
      source: "lumi_chat",
      confidence: 0.8,
      expiresAt: ttl72h,
    });

    suggestedGoal = {
      id: "goal-lumi-sleep-hygiene",
      title: "Tập thở 4-7-8 và ngâm chân nước ấm trước khi ngủ",
      titleEn: "Practice 4-7-8 breathing & warm foot soak before bed",
      description: "Xoa dịu hệ thần kinh giao cảm, giúp bạn dễ đi vào giấc ngủ sâu tại Thung Lũng Giấc Ngủ.",
      descriptionEn: "Calms your nervous system, guiding you into restorative sleep in Sleep Valley.",
      category: "zen",
      targetDays: 7,
      targetValue: 15,
      unit: "phút",
      unitEn: "mins",
      iconKey: "moon",
      suggestedReason: "Giúp tái tạo năng lượng sau giấc ngủ chập chờn",
      suggestedReasonEn: "Restores vitality after restless sleep",
    };

    lumiMessage =
      data.locale === "vi"
        ? `Lumi ôm bạn một cái thật ấm nhé, ${nameGreeting}! Giấc ngủ chập chờn sẽ khiến tinh thần mệt mỏi. Đêm nay hãy ghé qua Thung Lũng Giấc Ngủ, thử bài thở 4-7-8 dịu êm để tinh thần thư thái nhé.`
        : `Lumi gives you a warm hug, ${nameGreeting}! Restless sleep leaves your spirit weary. Tonight, visit Sleep Valley and try gentle 4-7-8 breathing to let peace settle in.`;
  } else if (isFatigueOrDigestive) {
    factsToUpsert.push({
      category: "recent_signals",
      factKey: "fatigue_or_indigestion",
      factValue: { reportedAt: nowIso },
      source: "lumi_chat",
      confidence: 0.8,
      expiresAt: ttl72h,
    });

    suggestedGoal = {
      id: "goal-lumi-digestive-tea",
      title: "Uống trà hoa cúc hoặc nước gừng ấm",
      titleEn: "Sip warm chamomile or ginger tea",
      description: "Giúp làm dịu đường tiêu hóa và xua tan khí trệ sau bữa ăn no.",
      descriptionEn: "Soothes your digestion and dispels fullness after a heavy meal.",
      category: "nutrition",
      targetDays: 5,
      targetValue: 1,
      unit: "ly",
      unitEn: "cup",
      iconKey: "leaf",
      suggestedReason: "Hỗ trợ êm bụng và tiêu hóa nhẹ nhàng",
      suggestedReasonEn: "Gentle digestive comfort",
    };

    lumiMessage =
      data.locale === "vi"
        ? `Lumi lắng nghe bạn rồi, ${nameGreeting}! Bụng ấm ách sau bữa ăn làm bước chân khám phá Làng Mây chậm lại đôi chút. Một ngụm trà thảo mộc ấm từ Nhà Thảo Mộc sẽ giúp cơ thể bạn nhẹ nhõm hơn nhiều.`
        : `Lumi hears you, ${nameGreeting}! A heavy stomach slows your steps across Cloud Village. A warm sip of herbal infusion from the Herbal Garden will bring gentle lightness back to your body.`;
  } else {
    // Default positive check-in
    factsToUpsert.push({
      category: "lifestyle_patterns",
      factKey: "positive_energy_streak",
      factValue: { streak: true, date: data.localDate },
      source: "lumi_chat",
      confidence: 0.8,
      expiresAt: ttl30d,
    });

    suggestedGoal = {
      id: "goal-lumi-morning-walk",
      title: "Đi dạo 20 phút đón nắng sớm Làng Mây",
      titleEn: "20-minute morning walk in Cloud Village sun",
      description: "Kích hoạt đồng hồ sinh học và duy trì năng lượng tích cực suốt ngày dài.",
      descriptionEn: "Activates your circadian rhythm and sustains vibrant energy all day.",
      category: "fitness",
      targetDays: 7,
      targetValue: 20,
      unit: "phút",
      unitEn: "mins",
      iconKey: "sun",
      suggestedReason: "Duy trì phong độ năng lượng dồi dào",
      suggestedReasonEn: "Sustains your joyful morning energy",
    };

    lumiMessage =
      data.locale === "vi"
        ? `Tuyệt vời quá ${nameGreeting}! Nhìn bạn tràn đầy sinh khí như hoa gazania đón nắng ở Làng Mây vậy. Hãy cùng Lumi giữ vững phong độ này trong chuyến phiêu lưu hôm nay nhé!`
        : `Wonderful news, ${nameGreeting}! You radiate fresh vitality like the gazania blossoms basking in Cloud Village. Let's carry this joyful momentum into today's adventures!`;
  }

  // 6. Allergy Hard Guard (AC-LUMI-SAF-02)
  let safetyFlag: "none" | "allergy_filtered" | "urgent_red_flag" = "none";
  const baselineFacts = await serviceRest<
    Array<{ fact_key: string; fact_value: Record<string, unknown> }>
  >(
    `healthclues_player_knowledge?user_id=eq.${auth.id}&category=eq.baseline_safety&select=fact_key,fact_value`
  ).catch(() => []);

  if (suggestedGoal && baselineFacts.length > 0) {
    const allergyKeys = baselineFacts
      .map((f) => f.fact_key.toLowerCase())
      .concat(
        baselineFacts.flatMap((f) =>
          Array.isArray(f.fact_value?.allergies)
            ? (f.fact_value.allergies as string[]).map((a) => a.toLowerCase())
            : []
        )
      );

    const goalMatchesAllergy = allergyKeys.some(
      (allergy) =>
        suggestedGoal?.title.toLowerCase().includes(allergy) ||
        suggestedGoal?.description.toLowerCase().includes(allergy)
    );

    if (goalMatchesAllergy) {
      safetyFlag = "allergy_filtered";
      // Fallback to safe hydration
      suggestedGoal = {
        id: "goal-lumi-hydration-pure",
        title: "Uống 2L nước lọc ấm tinh khiết",
        titleEn: "Drink 2L pure warm water",
        description: "Bổ sung đủ nước cho cơ thể một cách tinh khiết và an toàn tuyệt đối.",
        descriptionEn: "Replenishes pure hydration safely without any allergic irritation.",
        category: "hydration",
        targetDays: 7,
        targetValue: 2000,
        unit: "ml",
        unitEn: "ml",
        iconKey: "water",
        suggestedReason: "Lựa chọn an toàn tuyệt đối theo hồ sơ sức khỏe",
        suggestedReasonEn: "Pure safe choice based on your health profile",
      };
    }
  }

  // 7. Upsert facts into healthclues_player_knowledge
  const factKeys: string[] = [];
  for (const fact of factsToUpsert) {
    factKeys.push(fact.factKey);
    await serviceRest("healthclues_player_knowledge", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        user_id: auth.id,
        category: fact.category,
        fact_key: fact.factKey,
        fact_value: fact.factValue,
        source: fact.source,
        confidence: fact.confidence,
        expires_at: fact.expiresAt,
        updated_at: nowIso,
      }),
    }).catch((err) => {
      console.warn("Failed to upsert player knowledge fact:", fact.factKey, err);
    });
  }

  // 8. Save chat record to healthclues_lumi_chats
  await serviceRest("healthclues_lumi_chats", {
    method: "POST",
    body: JSON.stringify({
      user_id: auth.id,
      request_id: data.requestId,
      cadence_slot: data.cadenceSlot,
      local_date: data.localDate,
      locale: data.locale,
      prompt_text: "daily_checkin",
      user_reply_text: data.text ?? data.chipId ?? null,
      reply_source: data.replySource,
      lumi_response_text: lumiMessage,
      safety_flag: safetyFlag,
      suggested_goal: suggestedGoal,
      extracted_fact_keys: factKeys,
    }),
  });

  return NextResponse.json(
    {
      requestId: data.requestId,
      recorded: true,
      safetyFlag,
      lumiMessage,
      extractedCount: factKeys.length,
      suggestedGoal,
    },
    { headers: noStore }
  );
}
