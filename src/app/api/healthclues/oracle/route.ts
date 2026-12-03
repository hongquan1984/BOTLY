import { NextResponse } from "next/server";
import { z } from "zod";
import { isApiError, requireUser, serviceRest, userRpc } from "@/features/healthclues/server";
import {
  buildZodiacDailyInsight,
  createOracleProfile,
  synthesizeDailyFortune,
  type OracleProfile,
  type DailyFortune,
} from "@/features/healthclues/oracle/oracle-engine";
import { getTodayCanChi } from "@/features/healthclues/oracle/bazi-expert-engine";
import {
  generateLifetimeReadingForDb,
  parseLifetimeReadingMap,
  type LifetimeAiReading,
  type LifetimeReadingCacheMap,
} from "@/features/healthclues/oracle/lifetime-destiny-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store, max-age=0, private" };
const FREE_ORACLE_EDITS = 2;
const ORACLE_EDIT_FEE_COINS = 50;

function todayVnDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type DbProfileRow = {
  user_id: string;
  full_name: string;
  birth_date: string;
  birth_time: string | null;
  gender: "male" | "female" | "other";
  zodiac_sign: string;
  zodiac_element: string;
  lunar_birth_date: string;
  can_chi_year: string;
  can_chi_month: string;
  can_chi_day: string;
  can_chi_hour: string | null;
  element: "Kim" | "Mộc" | "Thủy" | "Hỏa" | "Thổ";
  element_detail: string;
  edit_count?: number;
  lifetime_reading?: LifetimeReadingCacheMap | LifetimeAiReading | null;
  lifetime_ai_source?: string | null;
  lifetime_generated_at?: string | null;
};

export interface OracleEditPolicy {
  editCount: number;
  freeEditLimit: number;
  freeEditsRemaining: number;
  editFee: number;
}

function buildEditPolicy(editCount = 0): OracleEditPolicy {
  const safeCount = Math.max(0, Number(editCount) || 0);
  return {
    editCount: safeCount,
    freeEditLimit: FREE_ORACLE_EDITS,
    freeEditsRemaining: Math.max(0, FREE_ORACLE_EDITS - safeCount),
    editFee: ORACLE_EDIT_FEE_COINS,
  };
}

type DbDailyRow = {
  id: string;
  fortune_date: string;
  vitality_score: number;
  theme_title: string;
  element_relation: string;
  lucky_color: string;
  avoid_color: string;
  fashion_advice: string;
  nutrition_nature: DailyFortune["nutritionNature"];
  universal_dishes: string[];
  nutrition_advice: string;
  favorable_hours: string;
  caution_hours: string;
  should_do: string;
  should_avoid: string;
  cosmic_quote: string;
  daily_reward_claimed: boolean;
  daily_reward_coins: number;
};

function mapDbProfile(row: DbProfileRow, locale: "vi" | "en" = "vi"): OracleProfile {
  const readingMap = parseLifetimeReadingMap(row.lifetime_reading);
  return {
    fullName: row.full_name,
    birthDate: row.birth_date,
    birthTime: row.birth_time ? row.birth_time.slice(0, 5) : undefined,
    gender: row.gender,
    zodiacSign: row.zodiac_sign,
    zodiacElement: row.zodiac_element,
    lunarBirthDate: row.lunar_birth_date,
    canChiYear: row.can_chi_year,
    canChiMonth: row.can_chi_month,
    canChiDay: row.can_chi_day,
    canChiHour: row.can_chi_hour ?? undefined,
    element: row.element,
    elementDetail: row.element_detail,
    lifetimeReading: readingMap[locale] ?? null,
  };
}

const inflightLifetimeGen = new Map<string, Promise<LifetimeAiReading>>();

/**
 * Lazy Dual-Language DB Cache:
 * - Serves cached `lifetime_reading[locale]` immediately (0 AI calls).
 * - Deduplicates concurrent first-time requests per user+locale so switching languages never fires double AI calls.
 * - Merges the missing locale cleanly into DB without touching `edit_count` or wallet coins.
 */
async function ensureLifetimeForLocale(
  userId: string,
  profile: OracleProfile,
  rawDbReading: unknown,
  locale: "vi" | "en"
): Promise<LifetimeAiReading> {
  const existingMap = parseLifetimeReadingMap(rawDbReading);
  const cached = existingMap[locale];
  if (cached) return cached;

  const inflightKey = `${userId}:${locale}`;
  const pending = inflightLifetimeGen.get(inflightKey);
  if (pending) return pending;

  const task = (async () => {
    const generated = await generateLifetimeReadingForDb(profile, locale);
    const nextMap: LifetimeReadingCacheMap = { ...existingMap, [locale]: generated };
    await serviceRest(
      `healthclues_oracle_profiles?user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          lifetime_reading: nextMap,
          lifetime_ai_source: generated.aiSource,
          lifetime_generated_at: generated.generatedAt,
          updated_at: new Date().toISOString(),
        }),
      }
    ).catch(() => {});
    return generated;
  })().finally(() => {
    inflightLifetimeGen.delete(inflightKey);
  });

  inflightLifetimeGen.set(inflightKey, task);
  return task;
}

function mapDbFortune(
  row: DbDailyRow,
  profile: OracleProfile,
  localDate: string,
  locale: "vi" | "en"
): DailyFortune {
  return {
    date: row.fortune_date,
    vitalityScore: row.vitality_score,
    themeTitle: row.theme_title,
    elementRelation: row.element_relation,
    luckyColor: row.lucky_color,
    avoidColor: row.avoid_color,
    fashionAdvice: row.fashion_advice,
    nutritionNature: row.nutrition_nature,
    universalDishes: Array.isArray(row.universal_dishes) ? row.universal_dishes : [],
    nutritionAdvice: row.nutrition_advice,
    favorableHours: row.favorable_hours,
    cautionHours: row.caution_hours,
    shouldDo: row.should_do,
    shouldAvoid: row.should_avoid,
    cosmicQuote: row.cosmic_quote,
    zodiacDaily: buildZodiacDailyInsight(profile.zodiacSign, localDate, locale),
  };
}

async function readWalletCoins(userId: string): Promise<number> {
  const rows = await serviceRest<Array<{ coins: number }>>(
    `healthclues_mobile_wallets?user_id=eq.${encodeURIComponent(userId)}&select=coins&limit=1`
  ).catch(() => []);
  return rows[0]?.coins ?? 0;
}

function normalizeBirthTime(raw: unknown): string {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!s) return "";
  const match = s.match(/^(\d{1,2})(?:\s*(?::|h|g|giờ)\s*(\d{0,2}))?(?::\d{2})?(?:\s*(?:p|phút))?$/i);
  if (!match) return s;
  const h = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 0;
  if (h < 0 || h > 23 || m < 0 || m > 59) return s;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const unlockSchema = z.object({
  action: z.enum(["unlock", "claim_daily"]).optional(),
  fullName: z.string().trim().min(1).max(80).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  birthTime: z.preprocess(normalizeBirthTime, z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().or(z.literal(""))),
  gender: z.enum(["male", "female", "other"]).optional(),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  locale: z.enum(["vi", "en"]).optional(),
}).strict();

// GET: Fetch authenticated user's persisted Oracle profile, today's fortune & wallet coins
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  const { searchParams } = new URL(request.url);
  const requestedDate = searchParams.get("localDate");
  const localDate =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : todayVnDate();
  const locale = searchParams.get("locale") === "en" ? "en" : "vi";

  try {
    const [profileRows, dailyRows, coins, consultations] = await Promise.all([
      serviceRest<DbProfileRow[]>(
        `healthclues_oracle_profiles?user_id=eq.${encodeURIComponent(auth.id)}&limit=1`
      ),
      serviceRest<DbDailyRow[]>(
        `healthclues_oracle_daily_cache?user_id=eq.${encodeURIComponent(auth.id)}&fortune_date=eq.${encodeURIComponent(localDate)}&limit=1`
      ),
      readWalletCoins(auth.id),
      serviceRest<Array<{ id: string; topic: string; question: string; answer: string; ai_source: string; created_at: string }>>(
        `healthclues_oracle_consultations?user_id=eq.${encodeURIComponent(auth.id)}&select=id,topic,question,answer,ai_source,created_at&order=created_at.desc&limit=5`
      ).catch(() => []),
    ]);

    const profileRow = profileRows[0];
    if (!profileRow) {
      return NextResponse.json(
        {
          ok: true,
          hasProfile: false,
          profile: null,
          fortune: null,
          dailyRewardClaimed: false,
          coins,
          editPolicy: buildEditPolicy(0),
          recentConsultations: consultations,
        },
        { headers }
      );
    }

    const profile = mapDbProfile(profileRow, locale);
    profile.lifetimeReading = await ensureLifetimeForLocale(
      auth.id,
      profile,
      profileRow.lifetime_reading,
      locale
    );

    let dailyRow = dailyRows[0];
    const fresh = synthesizeDailyFortune(profile, localDate, locale);
    const isStaleViCache =
      locale === "vi" &&
      (!dailyRow ||
        dailyRow.theme_title !== fresh.themeTitle ||
        !dailyRow.should_do?.includes("→ Vì sao:"));

    if (!dailyRow || isStaleViCache) {
      const generated = locale === "en" ? synthesizeDailyFortune(profile, localDate, "vi") : fresh;
      const inserted = await serviceRest<DbDailyRow[]>(
        "healthclues_oracle_daily_cache?on_conflict=user_id,fortune_date",
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify({
            user_id: auth.id,
            fortune_date: localDate,
            vitality_score: generated.vitalityScore,
            theme_title: generated.themeTitle,
            element_relation: generated.elementRelation,
            lucky_color: generated.luckyColor,
            avoid_color: generated.avoidColor,
            fashion_advice: generated.fashionAdvice,
            nutrition_nature: generated.nutritionNature,
            universal_dishes: generated.universalDishes,
            nutrition_advice: generated.nutritionAdvice,
            favorable_hours: generated.favorableHours,
            caution_hours: generated.cautionHours,
            should_do: generated.shouldDo,
            should_avoid: generated.shouldAvoid,
            cosmic_quote: generated.cosmicQuote,
            updated_at: new Date().toISOString(),
          }),
        }
      ).catch(() => []);
      if (inserted[0]) dailyRow = inserted[0];
    }

    const fortune =
      locale === "en"
        ? fresh
        : dailyRow
        ? mapDbFortune(dailyRow, profile, localDate, locale)
        : fresh;

    return NextResponse.json(
      {
        ok: true,
        hasProfile: true,
        profile,
        fortune,
        dailyRewardClaimed: Boolean(dailyRow?.daily_reward_claimed),
        coins,
        editPolicy: buildEditPolicy(profileRow.edit_count ?? 0),
        recentConsultations: consultations,
      },
      { headers }
    );
  } catch (err) {
    console.error("GET /api/healthclues/oracle failed:", err);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu Thiên Cơ Các." },
      { status: 503, headers }
    );
  }
}

// POST: Unlock / Save Natal Profile OR Claim Idempotent +20 Xu Daily Reward
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  let parsedBody: z.infer<typeof unlockSchema>;
  try {
    const raw: unknown = await request.json();
    const res = unlockSchema.safeParse(raw);
    if (!res.success) {
      return NextResponse.json(
        { error: "Thông tin bản mệnh không hợp lệ." },
        { status: 400, headers }
      );
    }
    parsedBody = res.data;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ." },
      { status: 400, headers }
    );
  }

  const localDate = parsedBody.localDate || todayVnDate();
  const locale = parsedBody.locale || "vi";

  // Action: Claim Daily +20 Xu Reward atomically
  if (parsedBody.action === "claim_daily") {
    try {
      const claimResult = await userRpc<{
        claimedNow: boolean;
        coinsAwarded: number;
        coins: number;
      }>("healthclues_claim_oracle_daily_v1", {
        p_user_id: auth.id,
        p_fortune_date: localDate,
        p_reward_coins: 20,
      });

      return NextResponse.json(
        {
          ok: true,
          claimedNow: claimResult.claimedNow,
          coinsAwarded: claimResult.coinsAwarded,
          coins: claimResult.coins,
        },
        { headers }
      );
    } catch (err) {
      console.error("Claim oracle daily reward failed:", err);
      return NextResponse.json(
        { error: "Không thể nhận thưởng Thiên Cơ hôm nay." },
        { status: 409, headers }
      );
    }
  }

  // Action: Unlock / Save Birth Profile
  if (!parsedBody.fullName || !parsedBody.birthDate) {
    return NextResponse.json(
      { error: "Vui lòng nhập Họ tên và Ngày sinh." },
      { status: 400, headers }
    );
  }

  const parsedDate = new Date(parsedBody.birthDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return NextResponse.json(
      { error: "Ngày sinh không hợp lệ." },
      { status: 400, headers }
    );
  }

  try {
    const cleanTime = parsedBody.birthTime ? parsedBody.birthTime.slice(0, 5) : undefined;
    const profile = createOracleProfile(
      parsedBody.fullName,
      parsedBody.birthDate,
      cleanTime,
      parsedBody.gender || "male"
    );

    const fortune = synthesizeDailyFortune(profile, localDate, locale);
    const todayCanChi = getTodayCanChi(localDate);
    let aiSource = "Bát Tự Lifestyle Synthesis Engine";

    const geminiKey = process.env.GEMINI_API_KEY || "";
    if (geminiKey) {
      try {
        const prompt =
          locale === "en"
            ? `You are White Crane Sage. Traveler: Name=${profile.fullName}, Destiny=${profile.elementDetail} (${profile.element}), Zodiac=${profile.zodiacSign}, Today=${todayCanChi}, Balance=${fortune.elementRelation}. Return JSON with 2 concise natural English fields: {"daily_quote":"...","zodiac_daily":"One sentence describing what ${profile.zodiacSign} may encounter today, mood, and wise response."}.`
            : `Bạn là Bạch Hạc Tiên Sinh. Lữ khách: Họ tên=${profile.fullName}, Bản mệnh=${profile.elementDetail} (${profile.element}), Cung=${profile.zodiacSign}, Lưu Nhật=${todayCanChi}. Mạch Ngũ Hành: ${fortune.elementRelation}. Trả về JSON 2 trường ngắn gọn thuyết phục: {"daily_quote":"1 câu chiêm nghiệm sâu sắc theo Ngũ Hành hôm nay","zodiac_daily":"Đúng 1 câu kiểu: Hôm nay ${profile.zodiacSign} dễ gặp..., tâm trạng..., nên..."}.`;

        const aiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.65,
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
            signal: AbortSignal.timeout(5000),
          }
        );

        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const text = aiData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text);
            if (parsed.daily_quote) fortune.cosmicQuote = String(parsed.daily_quote);
            if (parsed.zodiac_daily) fortune.zodiacDaily = String(parsed.zodiac_daily);
            aiSource = "Google Gemini Live AI (gemini-3.1-flash-lite-preview)";
          }
        }
      } catch {
        // Fallback smoothly to deterministic engine
      }
    }

    // Atomically save profile & enforce edit quota (2 free edits, 50 Xu per subsequent edit)
    const saveRes = await userRpc<{
      ok: boolean;
      code?: string;
      isFirstUnlock?: boolean;
      dataChanged?: boolean;
      editCount?: number;
      freeEditLimit?: number;
      freeEditsRemaining?: number;
      editFee?: number;
      coinsSpent?: number;
      coins?: number;
      shouldGenerateLifetime?: boolean;
    }>("healthclues_save_oracle_profile_v1", {
      p_user_id: auth.id,
      p_full_name: profile.fullName,
      p_birth_date: profile.birthDate,
      p_birth_time: profile.birthTime || null,
      p_gender: profile.gender,
      p_zodiac_sign: profile.zodiacSign,
      p_zodiac_element: profile.zodiacElement,
      p_lunar_birth_date: profile.lunarBirthDate,
      p_can_chi_year: profile.canChiYear,
      p_can_chi_month: profile.canChiMonth,
      p_can_chi_day: profile.canChiDay,
      p_can_chi_hour: profile.canChiHour || null,
      p_element: profile.element,
      p_element_detail: profile.elementDetail,
      p_edit_fee: ORACLE_EDIT_FEE_COINS,
      p_free_edit_limit: FREE_ORACLE_EDITS,
    });

    if (!saveRes.ok && saveRes.code === "insufficient_coins_edit") {
      return NextResponse.json(
        {
          ok: false,
          code: "insufficient_coins_edit",
          error:
            locale === "en"
              ? `You have used all ${FREE_ORACLE_EDITS} free profile edits. ${ORACLE_EDIT_FEE_COINS} Coins required to unlock a new chart.`
              : `Bạn đã dùng hết ${FREE_ORACLE_EDITS} lượt đổi thông tin miễn phí. Cần ${ORACLE_EDIT_FEE_COINS} Xu để khai mở lại bản mệnh!`,
          coins: saveRes.coins ?? 0,
          requiredCoins: ORACLE_EDIT_FEE_COINS,
          editPolicy: buildEditPolicy(saveRes.editCount ?? FREE_ORACLE_EDITS),
        },
        { status: 409, headers }
      );
    }

    // Lazy Dual-Language Lifetime Reading cache: reset on birth-data change, otherwise preserve & fill missing locale
    if (saveRes.shouldGenerateLifetime) {
      profile.lifetimeReading = await ensureLifetimeForLocale(auth.id, profile, null, locale);
    } else {
      const savedRows = await serviceRest<DbProfileRow[]>(
        `healthclues_oracle_profiles?user_id=eq.${encodeURIComponent(auth.id)}&select=lifetime_reading&limit=1`
      ).catch(() => []);
      profile.lifetimeReading = await ensureLifetimeForLocale(
        auth.id,
        profile,
        savedRows[0]?.lifetime_reading,
        locale
      );
    }

    // Check existing daily cache to preserve daily_reward_claimed if already claimed today
    const existingDaily = await serviceRest<DbDailyRow[]>(
      `healthclues_oracle_daily_cache?user_id=eq.${encodeURIComponent(auth.id)}&fortune_date=eq.${encodeURIComponent(localDate)}&limit=1`
    ).catch(() => []);

    const alreadyClaimed = Boolean(existingDaily[0]?.daily_reward_claimed);

    await serviceRest("healthclues_oracle_daily_cache?on_conflict=user_id,fortune_date", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        user_id: auth.id,
        fortune_date: localDate,
        vitality_score: fortune.vitalityScore,
        theme_title: fortune.themeTitle,
        element_relation: fortune.elementRelation,
        lucky_color: fortune.luckyColor,
        avoid_color: fortune.avoidColor,
        fashion_advice: fortune.fashionAdvice,
        nutrition_nature: fortune.nutritionNature,
        universal_dishes: fortune.universalDishes,
        nutrition_advice: fortune.nutritionAdvice,
        favorable_hours: fortune.favorableHours,
        caution_hours: fortune.cautionHours,
        should_do: fortune.shouldDo,
        should_avoid: fortune.shouldAvoid,
        cosmic_quote: fortune.cosmicQuote,
        updated_at: new Date().toISOString(),
      }),
    });

    const coins = typeof saveRes.coins === "number" ? saveRes.coins : await readWalletCoins(auth.id);

    return NextResponse.json(
      {
        ok: true,
        profile,
        fortune,
        dailyRewardClaimed: alreadyClaimed,
        coins,
        editCoinsSpent: saveRes.coinsSpent ?? 0,
        dataChanged: Boolean(saveRes.dataChanged),
        editPolicy: buildEditPolicy(saveRes.editCount ?? 0),
        aiSource: profile.lifetimeReading?.aiSource || aiSource,
        message: "Khai mở bản mệnh thành công!",
      },
      { headers }
    );
  } catch (err) {
    console.error("POST /api/healthclues/oracle failed:", err);
    return NextResponse.json(
      { error: "Không thể lưu dữ liệu bản mệnh." },
      { status: 503, headers }
    );
  }
}
