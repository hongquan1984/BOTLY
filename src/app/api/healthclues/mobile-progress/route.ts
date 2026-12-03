import { NextResponse } from "next/server";
import { isApiError, requireUser, serviceRest, userRpc } from "@/features/healthclues/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, max-age=0, private" };

type Goal = Record<string, unknown> & { id: string; status?: string };
type MobileCheckinMood = "energized" | "slept_well" | "okay" | "tired";
type MobileCheckin = {
  localDate: string;
  statuses: Record<string, "done" | "not_yet" | "skipped">;
  stars: number;
  note: string;
  mood?: MobileCheckinMood | null;
  restDay?: boolean;
  submitted: true;
  timestamp: string;
};

function validGoal(value: unknown): value is Goal {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const goal = value as Record<string, unknown>;
  return typeof goal.id === "string" && /^[a-zA-Z0-9._:-]{1,120}$/.test(goal.id) && typeof goal.title === "string" && goal.title.trim().length > 0 && goal.title.length <= 180 && ["active", "saved_for_later", "skipped"].includes(String(goal.status ?? "active"));
}

type ProfileSnapshot = { profile: Record<string, unknown>; updated_at: string };

async function readProfile(userId: string): Promise<ProfileSnapshot> {
  let snapshot = await findProfile(userId);
  if (!snapshot) {
    const defaultProfile = {
      topic: "General wellness",
      safetyLevel: "none",
      twoWeekGoal: "Find interesting new information",
      presentation: "A mix of everything",
      foodSafetyHold: false,
      refreshFrequency: "Weekly",
      specificInterests: [],
      activitySafetyHold: false,
      contentPreferences: [],
      excludedIngredients: [],
      comfortableActivityTime: "I only want to read",
      mobileJourneyGoals: [],
      mobileDailyCheckins: [],
    };
    const now = new Date().toISOString();
    const inserted = await serviceRest<ProfileSnapshot[]>(
      "healthclues_profiles?select=profile,updated_at",
      {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          user_id: userId,
          profile: defaultProfile,
          consent_version: "healthclues-profile-consent-v1",
          consented_at: now,
          updated_at: now,
          version: 1,
        }),
      }
    );
    snapshot = inserted[0];
  }
  if (!snapshot) throw new Error("MOBILE_PROFILE_MISSING");
  return snapshot;
}

async function findProfile(userId: string): Promise<ProfileSnapshot | undefined> {
  const rows = await serviceRest<ProfileSnapshot[]>(`healthclues_profiles?user_id=eq.${encodeURIComponent(userId)}&select=profile,updated_at&limit=1`);
  return rows[0];
}

async function readWalletCoins(userId: string): Promise<number> {
  const rows = await serviceRest<Array<{ coins: number }>>(`healthclues_mobile_wallets?user_id=eq.${encodeURIComponent(userId)}&select=coins&limit=1`);
  if (rows.length === 0) return 0;
  const coins = rows[0].coins;
  if (!Number.isSafeInteger(coins) || coins < 0) throw new Error("MOBILE_WALLET_INVALID");
  return coins;
}

async function saveProfile(userId: string, snapshot: ProfileSnapshot, profile: ProfileSnapshot["profile"]) {
  // Reject stale replacements from concurrent Journey and check-in writes.
  const updatedAt = new Date(Math.max(Date.now(), Date.parse(snapshot.updated_at) + 1)).toISOString();
  const updated = await serviceRest<Array<{ user_id: string }>>(
    `healthclues_profiles?user_id=eq.${encodeURIComponent(userId)}&updated_at=eq.${encodeURIComponent(snapshot.updated_at)}&select=user_id`,
    { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ profile, updated_at: updatedAt }) },
  );
  return updated.length === 1;
}

function profileConflict() {
  return NextResponse.json({ error: "Mobile progress changed. Please try again." }, { status: 409, headers });
}

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;
  try {
    const [snapshot, coins] = await Promise.all([findProfile(auth.id), readWalletCoins(auth.id)]);
    const profile = snapshot?.profile;
    const goals = Array.isArray(profile?.mobileJourneyGoals) ? profile.mobileJourneyGoals.filter(validGoal) : [];
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const checkins = Array.isArray(profile?.mobileDailyCheckins) ? profile.mobileDailyCheckins as MobileCheckin[] : [];
    return NextResponse.json({ goals, todayCheckin: checkins.find(item => item.localDate === today) ?? null, checkins: checkins.slice(-30), coins }, { headers });
  } catch {
    return NextResponse.json({ error: "Mobile progress could not be loaded." }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (isApiError(auth)) return auth.response;
  let body: { action?: unknown; goals?: unknown; localDate?: unknown; statuses?: unknown; note?: unknown; mood?: unknown; restDay?: unknown; stars?: unknown; amount?: unknown };
  try {
    const payload: unknown = await request.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("MOBILE_PROGRESS_INVALID");
    body = payload;
  } catch {
    return NextResponse.json({ error: "Mobile progress is invalid." }, { status: 400, headers });
  }
  try {
    const action = body.action;
    if (action === "add_coins") {
      return NextResponse.json({ error: "Coins are awarded through verified rewards." }, { status: 403, headers });
    }
    if (action === "spend_coins") {
      const amount = body.amount;
      if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0 || amount > 10000) {
        return NextResponse.json({ error: "Coin amount is invalid." }, { status: 400, headers });
      }
      const coins = await userRpc<number | null>("healthclues_adjust_mobile_wallet_v1", {
        p_user_id: auth.id,
        p_delta: -amount,
      });
      if (coins === null) {
        return NextResponse.json({ error: "Not enough coins." }, { status: 409, headers });
      }
      if (typeof coins !== "number" || !Number.isSafeInteger(coins) || coins < 0) throw new Error("MOBILE_WALLET_INVALID");
      return NextResponse.json({ coins }, { headers });
    }
    if (action !== "save_goals" && action !== "save_checkin") {
      return NextResponse.json({ error: "Unknown mobile progress action." }, { status: 400, headers });
    }
    const snapshot = await readProfile(auth.id);
    const { profile } = snapshot;
    if (action === "save_goals") {
      if (!Array.isArray(body.goals) || body.goals.length > 24 || body.goals.some(goal => !validGoal(goal))) return NextResponse.json({ error: "Journey goals are invalid." }, { status: 400, headers });
      const goals = body.goals as Goal[];
      const previous = Array.isArray(profile.mobileJourneyGoals) ? profile.mobileJourneyGoals.filter(validGoal) as Goal[] : [];
      const previousIds = new Set(previous.map(goal => goal.id));
      const added = goals.find(goal => !previousIds.has(goal.id));
      if (!(await saveProfile(auth.id, snapshot, { ...profile, mobileJourneyGoals: goals }))) return profileConflict();
      if (added) {
        await serviceRest("healthclues_xp_ledger?on_conflict=user_id,idempotency_key", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ user_id: auth.id, source_type: "learning", source_id: `mobile-journey-goal:${added.id}`, idempotency_key: `mobile-journey-goal:${added.id}`, amount: 20, reason_code: "mobile_journey_goal_created" }) });
      }
      return NextResponse.json({ goals }, { headers });
    }
    if (typeof body.localDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.localDate) || !body.statuses || typeof body.statuses !== "object" || Array.isArray(body.statuses)) return NextResponse.json({ error: "Daily check-in is invalid." }, { status: 400, headers });
    const statuses = Object.fromEntries(Object.entries(body.statuses as Record<string, unknown>).filter(([, value]) => ["done", "not_yet", "skipped"].includes(String(value)))) as MobileCheckin["statuses"];
    const validMoods = ["energized", "slept_well", "okay", "tired"] as const;
    const mood = typeof body.mood === "string" && validMoods.includes(body.mood as MobileCheckinMood) ? (body.mood as MobileCheckinMood) : null;
    const restDay = body.restDay === true;
    const checkin: MobileCheckin = { localDate: body.localDate, statuses, stars: Number.isInteger(body.stars) ? Number(body.stars) : 0, note: typeof body.note === "string" ? body.note.slice(0, 4000) : "", mood, restDay, submitted: true, timestamp: new Date().toISOString() };
    const history = Array.isArray(profile.mobileDailyCheckins) ? profile.mobileDailyCheckins.filter(item => item && typeof item === "object" && (item as { localDate?: unknown }).localDate !== body.localDate) : [];
    if (!(await saveProfile(auth.id, snapshot, { ...profile, mobileDailyCheckins: [...history, checkin].slice(-90) }))) return profileConflict();
    await serviceRest("healthclues_xp_ledger?on_conflict=user_id,idempotency_key", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ user_id: auth.id, source_type: "daily_checkin", source_id: `mobile-checkin:${body.localDate}`, idempotency_key: `mobile-checkin:${auth.id}:${body.localDate}`, amount: Math.max(1, Object.values(statuses).filter(value => value === "done").length * 10), reason_code: "mobile_daily_checkin" }) });
    const ledger = await serviceRest<Array<{ amount: number }>>(`healthclues_xp_ledger?user_id=eq.${encodeURIComponent(auth.id)}&select=amount&limit=10000`);
    return NextResponse.json({ checkin, xpTotal: ledger.reduce((sum, row) => sum + row.amount, 0) }, { headers });
  } catch {
    return NextResponse.json({ error: "Mobile progress could not be saved." }, { status: 503, headers });
  }
}
