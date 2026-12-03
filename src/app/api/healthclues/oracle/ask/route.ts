import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { isApiError, requireUser, serviceRest, userRpc } from "@/features/healthclues/server";
import { createOracleProfile } from "@/features/healthclues/oracle/oracle-engine";
import {
  analyzeBaziDeep,
  classifyOracleTopic,
  computeBaziContext,
} from "@/features/healthclues/oracle/bazi-expert-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store, max-age=0, private" };
const ASK_COST_COINS = 30;

const askSchema = z.object({
  question: z.string().trim().min(1).max(500),
  requestId: z.string().uuid().optional(),
  locale: z.enum(["vi", "en"]).optional(),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  profile: z
    .object({
      fullName: z.string().optional(),
      canChiYear: z.string().optional(),
      canChiMonth: z.string().optional(),
      canChiDay: z.string().optional(),
      canChiHour: z.string().optional(),
      elementDetail: z.string().optional(),
      element: z.string().optional(),
      zodiacSign: z.string().optional(),
    })
    .optional(),
}).strict();

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;

  let body: z.infer<typeof askSchema>;
  try {
    const raw: unknown = await request.json();
    const parsed = askSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Câu hỏi hoặc mã yêu cầu không hợp lệ." },
        { status: 400, headers }
      );
    }
    body = parsed.data;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ." },
      { status: 400, headers }
    );
  }

  const locale = body.locale || "vi";
  const requestId = body.requestId || randomUUID();

  try {
    // 1. Replay check before hitting wallet or AI
    const existingRows = await serviceRest<
      Array<{ id: string; question: string; answer: string; ai_source: string }>
    >(
      `healthclues_oracle_consultations?user_id=eq.${encodeURIComponent(auth.id)}&request_id=eq.${encodeURIComponent(requestId)}&limit=1`
    ).catch(() => []);

    const walletRows = await serviceRest<Array<{ coins: number }>>(
      `healthclues_mobile_wallets?user_id=eq.${encodeURIComponent(auth.id)}&select=coins&limit=1`
    ).catch(() => []);
    const currentCoins = walletRows[0]?.coins ?? 0;

    if (existingRows.length > 0) {
      return NextResponse.json(
        {
          ok: true,
          duplicate: true,
          consultationId: existingRows[0].id,
          question: existingRows[0].question,
          answer: existingRows[0].answer,
          aiSource: existingRows[0].ai_source,
          coins: currentCoins,
        },
        { headers }
      );
    }

    if (currentCoins < ASK_COST_COINS) {
      return NextResponse.json(
        {
          error:
            locale === "en"
              ? "Not enough Coins (30 Coins required)."
              : "Bạn cần ít nhất 30 Xu để thỉnh an Bạch Hạc Tiên Sinh.",
          code: "insufficient_coins",
          coins: currentCoins,
        },
        { status: 409, headers }
      );
    }

    // 2. Prefer server-persisted DB Oracle Profile over client payload
    const dbProfileRows = await serviceRest<
      Array<{
        full_name: string;
        can_chi_year: string;
        can_chi_month: string;
        can_chi_day: string;
        can_chi_hour: string | null;
        element_detail: string;
        element: string;
        zodiac_sign: string;
      }>
    >(
      `healthclues_oracle_profiles?user_id=eq.${encodeURIComponent(auth.id)}&limit=1`
    ).catch(() => []);

    const fallbackProfile = createOracleProfile("Lữ Khách", "1998-09-12", "09:30", "male");
    const dbProfile = dbProfileRows[0];

    const baziProfile = dbProfile
      ? {
          fullName: dbProfile.full_name,
          yearCanChi: dbProfile.can_chi_year,
          monthCanChi: dbProfile.can_chi_month,
          dayCanChi: dbProfile.can_chi_day,
          hourCanChi: dbProfile.can_chi_hour || fallbackProfile.canChiHour,
          napAm: dbProfile.element_detail,
          element: dbProfile.element,
          zodiac: dbProfile.zodiac_sign,
        }
      : {
          fullName: body.profile?.fullName || fallbackProfile.fullName,
          yearCanChi: body.profile?.canChiYear || fallbackProfile.canChiYear,
          monthCanChi: body.profile?.canChiMonth || fallbackProfile.canChiMonth,
          dayCanChi: body.profile?.canChiDay || fallbackProfile.canChiDay,
          hourCanChi: body.profile?.canChiHour || fallbackProfile.canChiHour,
          napAm: body.profile?.elementDetail || fallbackProfile.elementDetail,
          element: body.profile?.element || fallbackProfile.element,
          zodiac: body.profile?.zodiacSign || fallbackProfile.zodiacSign,
        };

    // 3. Pre-compute authoritative Bát Tự metrics & invoke live Gemini 3.x (fallback to expert engine)
    const ctx = computeBaziContext(baziProfile, body.question, body.localDate, locale);
    let answer = "";
    let aiSource = "Bát Tự Expert Engine";

    const geminiKey = process.env.GEMINI_API_KEY || "";
    if (geminiKey) {
      const prompt =
        locale === "en"
          ? `You are White Crane Sage, an intuitive Eastern Five-Element Strategist & Life Advisor for international players. Answer the user's SPECIFIC question directly using ONLY the verified chart math below—frame insights in clear, empowering modern psychology and Five-Element energy balance (NEVER use ominous or opaque literal calques like "7 Killings", "Hurting Officer", "Rob Wealth", or "Weak Body").
VERIFIED CHART:
- Name: ${ctx.name} | Archetype Essence: ${ctx.napAm}
- Pillars: Year ${ctx.yearCanChi} · Month ${ctx.monthCanChi} · Day ${ctx.dayCanChi} · Hour ${ctx.hourCanChi}
- Core Temperament: ${ctx.dayCan} ${ctx.dayElEn} (${ctx.dayYinYangEn}), Month ${ctx.monthChi} → ${ctx.isWeak ? "Receptive Flow (thrives with supportive allies & preparation)" : "High-Drive Temperament (thrives through focused output & discipline)"}
- Balancing Elements: ${ctx.dungThanEn} | Watch Out For: ${ctx.kyThanEn}
- Today (${ctx.todayCanChi}): ${ctx.todayRelationEn}
- Tomorrow (${ctx.tomorrowCanChi}): ${ctx.tomorrowRelationEn} (${ctx.tomorrowXungTextEn})
- Next Month (${ctx.nextMonthLabel} · ${ctx.nextMonthCanChi}): ${ctx.nextMonthRelationEn}
- Branch Notes: ${ctx.xungTextEn}
- Best Hours: ${ctx.goldenHoursEn} | Colors: ${ctx.favorableColorsEn}

USER QUESTION: "${body.question}"

Rules: Answer the user's exact question & timeframe directly (e.g., if asking about tomorrow or sports/health, analyze tomorrow's energy alignment & exact activity verdict/sport choices directly). NO greetings. Return ONLY valid JSON with exact 3 non-empty string arrays (each array having 2–3 crisp strings formatted as "• Label: 1-2 concrete sentences", no markdown ** or #):
{
  "section1_bullets": ["• Energy & Chart Alignment: ...", "• Target Timing: ..."],
  "section2_bullets": ["• Direct Verdict: ...", "• Key Strategy: ..."],
  "section3_bullets": ["• Best Window & Action: ...", "• Balancing Element & Mindful Tip: ..."]
}`
          : `Bạn là Bạch Hạc Tiên Sinh - bậc thầy Bát Tự & Tử Vi thực chiến. Hãy trả lời TRỰC DIỆN vào đúng câu hỏi và mốc thời gian của người dùng dựa trên số liệu Tứ Trụ đã tính sẵn dưới đây. Tuyệt đối KHÔNG chào hỏi, KHÔNG nói chung chung hay lạc đề (ví dụ hỏi "mai có đi thể thao được không" thì kết luận thẳng có nên đi hay nên tập nhẹ dựa trên Lưu Nhật NGÀY MAI Canh Tuất / Dụng Thần, gợi ý đúng môn thể thao cụ thể; hỏi công việc tháng sau thì phân tích đúng Lưu Nguyệt tháng sau).
SỐ LIỆU TỨ TRỤ CHUẨN XÁC:
- Lữ khách: ${ctx.name} | Nạp Âm: ${ctx.napAm}
- Tứ Trụ: Năm ${ctx.yearCanChi} · Tháng ${ctx.monthCanChi} · Ngày ${ctx.dayCanChi} · Giờ ${ctx.hourCanChi}
- Nhật Chủ: ${ctx.dayCan} ${ctx.dayEl} (${ctx.dayYinYang}), sinh tháng ${ctx.monthChi} (${ctx.monthEl}) → ${ctx.isWeak ? "Thân Nhược (cần Ấn & Tỷ Kiếp)" : "Thân Vượng (cần Thực Thương & Tài)"}
- Dụng Thần: ${ctx.dungThan} | Kỵ Thần: ${ctx.kyThan}
- Lưu Nhật hôm nay (${ctx.todayCanChi}): ${ctx.todayRelation}
- Lưu Nhật ngày mai (${ctx.tomorrowCanChi}): ${ctx.tomorrowRelation} · ${ctx.tomorrowXungText}
- Lưu Nguyệt tháng sau (${ctx.nextMonthLabel} · ${ctx.nextMonthCanChi}): ${ctx.nextMonthRelation}
- Tương tác Địa Chi: ${ctx.xungText}
- Giờ tốt hợp mệnh: ${ctx.goldenHoursVi} | Màu hợp Dụng Thần: ${ctx.favorableColorsVi}

CÂU HỎI: "${body.question}"

Chỉ trả về DUY NHẤT JSON hợp lệ gồm 3 mảng (mỗi mảng 2–3 gạch đầu dòng ngắn gọn súc tích dạng "• Nhãn: 1–2 câu trực diện, không dùng ### hay **"):
{
  "section1_bullets": ["• Lá số & Nhật Chủ: ...", "• Lưu Vận mốc thời gian hỏi: ..."],
  "section2_bullets": ["• Kết luận thẳng: ...", "• Phân tích & Gợi ý cụ thể: ..."],
  "section3_bullets": ["• Giờ vàng / Hành động: ...", "• Y phục & Lưu ý cân bằng: ..."]
}`;

      const candidateModels = [
        "gemini-3.1-flash-lite-preview",
        "gemini-3-flash-preview",
        "gemini-flash-latest",
      ];
      const normBullet = (s: string) => {
        const cleaned = String(s || "").replace(/\*\*/g, "").replace(/^[-*•\s]+/, "").trim();
        return cleaned ? `• ${cleaned}` : "";
      };
      for (const modelName of candidateModels) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.45,
                  maxOutputTokens: 1600,
                  thinkingConfig: { thinkingBudget: 0 },
                },
              }),
              signal: AbortSignal.timeout(12000),
            }
          );

          if (res.ok) {
            const geminiData = await res.json();
            const parts: Array<{ text?: string }> = geminiData?.candidates?.[0]?.content?.parts || [];
            const rawJson = parts.map((p) => p?.text || "").join("").trim();
            if (rawJson) {
              const parsed = JSON.parse(rawJson) as {
                section1_bullets?: unknown[];
                section2_bullets?: unknown[];
                section3_bullets?: unknown[];
              };
              const s1 = Array.isArray(parsed.section1_bullets) ? parsed.section1_bullets.map((x) => normBullet(String(x))).filter(Boolean) : [];
              const s2 = Array.isArray(parsed.section2_bullets) ? parsed.section2_bullets.map((x) => normBullet(String(x))).filter(Boolean) : [];
              const s3 = Array.isArray(parsed.section3_bullets) ? parsed.section3_bullets.map((x) => normBullet(String(x))).filter(Boolean) : [];
              if (s1.length > 0 && s2.length > 0 && s3.length > 0) {
                answer =
                  locale === "en"
                    ? `1. [BAZI CHART & TRANSIT BASIS]:\n${s1.join("\n")}\n\n2. [PRACTICAL ANALYSIS - TOPIC ANSWER]:\n${s2.join("\n")}\n\n3. [CONCRETE ACTION STRATEGY]:\n${s3.join("\n")}`
                    : `1. [CĂN CỨ MỆNH LÝ BÁT TỰ]:\n${s1.join("\n")}\n\n2. [PHÂN TÍCH THỰC CHIẾN - TRỌNG TÂM CÂU HỎI]:\n${s2.join("\n")}\n\n3. [SÁCH LƯỢC HÀNH ĐỘNG CỤ THỂ]:\n${s3.join("\n")}`;
                aiSource = `Google Gemini AI (${modelName})`;
                break;
              }
            }
          }
        } catch {
          // Try next available Gemini model or fall back cleanly to Bát Tự Expert Engine
        }
      }
    }

    if (!answer) {
      answer = analyzeBaziDeep(baziProfile, body.question, ctx.todayCanChi, locale, body.localDate);
    }

    // 4. Commit atomically via server RPC (deducts 30 Xu + records consultation + prevents race replay)
    const topic = classifyOracleTopic(body.question);
    const spendResult = await userRpc<{
      ok: boolean;
      code?: string;
      duplicate?: boolean;
      consultationId?: string;
      answer?: string;
      aiSource?: string;
      coins: number;
    }>("healthclues_spend_oracle_ask_v1", {
      p_user_id: auth.id,
      p_request_id: requestId,
      p_topic: topic,
      p_question: body.question,
      p_answer: answer,
      p_cost: ASK_COST_COINS,
      p_ai_source: aiSource,
    });

    if (!spendResult.ok) {
      return NextResponse.json(
        {
          error:
            locale === "en"
              ? "Not enough Coins (30 Coins required)."
              : "Bạn cần ít nhất 30 Xu để thỉnh an Bạch Hạc Tiên Sinh.",
          code: spendResult.code || "insufficient_coins",
          coins: spendResult.coins,
        },
        { status: 409, headers }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        duplicate: Boolean(spendResult.duplicate),
        consultationId: spendResult.consultationId,
        question: body.question,
        answer: spendResult.answer || answer,
        aiSource: spendResult.aiSource || aiSource,
        coins: spendResult.coins,
      },
      { headers }
    );
  } catch (error) {
    console.error("Ask Oracle API error:", error);
    return NextResponse.json(
      { error: "Bạch Hạc Tiên Sinh đang tịnh tu, vui lòng thử lại sau." },
      { status: 503, headers }
    );
  }
}
