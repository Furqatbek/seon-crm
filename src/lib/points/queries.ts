import "server-only";

import { DEFAULT_POINTS_SETTINGS, type PointsSettings } from "@/lib/domain/points";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/supabase/types";

// Points — docs/SPEC.md → "Points and rewards add-on". Staff read the ledger
// directly; a teacher reads only through database functions that check the
// group is their own.

async function db() {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}

const SETTINGS =
  "enabled, present, late, perfect_month, perfect_month_min_lessons, on_time, referral, max_per_action, teacher_daily_cap, game_win_coins, game_daily_rewarded_wins, game_pair_daily_cap, game_min_questions, test_coins_per_correct, test_questions, test_seconds_per_question";

export async function getPointsSettings(): Promise<PointsSettings> {
  const supabase = await db();
  const { data, error } = await supabase.from("points_settings").select(SETTINGS).single();
  // The table is missing while a deploy is ahead of its migration: the programme is simply off.
  if (error && (error.code === "PGRST205" || error.code === "42P01")) return { ...DEFAULT_POINTS_SETTINGS, enabled: false };
  if (error) throw new Error(error.message);
  return data;
}

export type PointPreset = Pick<
  Tables<"point_presets">,
  "id" | "kind" | "points" | "label_uz" | "label_ru" | "label_en" | "is_active"
>;

/**
 * Presets in their order, awards first. Teachers choose from the active ones;
 * History also needs the names of presets that were removed since.
 */
export async function getPointPresets(options: { activeOnly: boolean; withArchived?: boolean }): Promise<PointPreset[]> {
  const supabase = await db();
  let query = supabase
    .from("point_presets")
    .select("id, kind, points, label_uz, label_ru, label_en, is_active")
    .order("kind")
    .order("sort")
    .order("created_at");
  if (!options.withArchived) query = query.is("archived_at", null);
  if (options.activeOnly) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

/** This month's points of each student in a group: student id → points. */
export async function getGroupMonthPoints(groupId: string): Promise<Record<string, number>> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("group_month_points", { p_group_id: groupId });
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((row) => [row.student_id, row.points]));
}

export type HistoryRow = {
  id: string;
  at: string;
  studentName: string;
  groupName: string | null;
  delta: number;
  presetId: string | null;
  reason: string | null;
  isUndo: boolean;
};

/** Every point the signed-in teacher gave or took this month, newest first. */
export async function getTeacherPointsHistory(): Promise<HistoryRow[]> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("teacher_points_history");
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    id: row.id,
    at: row.created_at,
    studentName: row.student_name,
    groupName: row.group_name,
    delta: row.delta,
    presetId: row.preset_id,
    reason: row.reason,
    isUndo: row.is_undo,
  }));
}

export type StudentPointsRow = {
  id: string;
  at: string;
  delta: number;
  source: Enums<"points_source">;
  reason: string | null;
  isUndo: boolean;
  group: string | null;
  preset: Pick<PointPreset, "label_uz" | "label_ru" | "label_en"> | null;
  by: string | null;
};

export type StudentPoints = {
  balance: number;
  earnedThisMonth: number;
  earnedAllTime: number;
  /** Left out of the TV and the bot's top lists; staff still see the rank. */
  hidden: boolean;
  /** The latest rows, newest first. */
  rows: StudentPointsRow[];
};

/** The most rows shown on a student's Points tab. */
export const STUDENT_POINTS_ROWS = 200;

export async function getStudentPoints(studentId: string): Promise<StudentPoints> {
  const supabase = await db();
  const [totals, student, ledger] = await Promise.all([
    supabase.from("student_points").select("balance, earned_this_month, earned_all_time").eq("student_id", studentId).maybeSingle(),
    supabase.from("students").select("leaderboard_hidden").eq("id", studentId).maybeSingle(),
    supabase
      .from("points_ledger")
      .select(
        "id, created_at, delta, source, reason, dedupe_key, group:groups(name), preset:point_presets(label_uz, label_ru, label_en), author:profiles(full_name)",
      )
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(STUDENT_POINTS_ROWS),
  ]);
  if (totals.error) throw new Error(totals.error.message);
  if (ledger.error) throw new Error(ledger.error.message);
  return {
    balance: totals.data?.balance ?? 0,
    earnedThisMonth: totals.data?.earned_this_month ?? 0,
    earnedAllTime: totals.data?.earned_all_time ?? 0,
    hidden: student.data?.leaderboard_hidden ?? false,
    rows: ledger.data.map((row) => ({
      id: row.id,
      at: row.created_at,
      delta: row.delta,
      source: row.source,
      reason: row.reason,
      isUndo: row.dedupe_key?.startsWith("undo:") ?? false,
      group: row.group?.name ?? null,
      preset: row.preset,
      by: row.author?.full_name ?? null,
    })),
  };
}

export type BoardRow = { studentId: string; name: string; points: number; rank: number; hidden: boolean };

/**
 * A leaderboard: one group or the whole centre, a Tashkent month ("YYYY-MM",
 * the current one when left out) or all-time. Null when the caller may not
 * see that board.
 */
export async function getLeaderboard(board: {
  groupId?: string;
  period: "month" | "all";
  month?: string;
}): Promise<BoardRow[] | null> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("leaderboard", {
    p_scope: board.groupId ? "group" : "centre",
    p_group_id: board.groupId,
    p_period: board.period,
    p_month: board.period === "month" && board.month ? `${board.month}-01` : undefined,
  });
  if (error) {
    // 42501: not theirs. PGRST202: the function is missing while a deploy is ahead of its migration.
    if (error.code === "42501" || error.code === "PGRST202") return null;
    throw new Error(error.message);
  }
  return data.map((row) => ({
    studentId: row.student_id,
    name: row.display_name,
    points: row.points,
    rank: row.rank,
    hidden: row.hidden,
  }));
}

export type TvSettings = { token: string; language: "uz" | "ru" | "en" };

/** The TV link's secret and language. Owner only: the database refuses anyone else. */
export async function getTvSettings(): Promise<TvSettings> {
  const supabase = await db();
  const [token, settings] = await Promise.all([
    supabase.rpc("points_tv_token"),
    supabase.from("points_settings").select("tv_language").single(),
  ]);
  if (token.error) throw new Error(token.error.message);
  if (settings.error) throw new Error(settings.error.message);
  return { token: token.data, language: settings.data.tv_language };
}

export type TvRow = { name: string; points: number; rank: number };
export type TvBoard = {
  centre_name: string;
  language: "uz" | "ru" | "en";
  /** The month on show, "YYYY-MM". */
  month: string;
  centre: TvRow[];
  groups: Array<{ name: string; rows: TvRow[] }>;
};

/** What the TV shows, or null when the token is wrong. No login: the token is the key. */
export async function getTvBoard(token: string): Promise<TvBoard | null> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("tv_board", { p_token: token });
  if (error) return null;
  return (data as TvBoard | null) ?? null;
}

export type Reward = Pick<Tables<"rewards">, "id" | "name" | "description" | "cost" | "stock" | "is_active" | "photo_path"> & {
  /** A link to the photo that works for an hour, or null without a photo. */
  photoUrl: string | null;
  /** Variants on offer, such as sizes. With any, the reward is ordered by variant and its own stock is not used. */
  variants: RewardVariant[];
};

export type RewardVariant = {
  id: string;
  /** In uz, ru, en and ko. */
  name: Record<"uz" | "ru" | "en" | "ko", string>;
  /** null = unlimited */
  stock: number | null;
};

/** The catalogue, cheapest first. Staff get the rewards that are switched off too; archived ones never. */
export async function getRewards(options: { activeOnly: boolean }): Promise<Reward[]> {
  const supabase = await db();
  let query = supabase
    .from("rewards")
    .select("id, name, description, cost, stock, is_active, photo_path, reward_variants(id, name, stock, archived_at, created_at)")
    .is("archived_at", null)
    .order("cost")
    .order("name");
  if (options.activeOnly) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) {
    // The table is missing while a deploy is ahead of its migration.
    if (error.code === "PGRST205" || error.code === "42P01") return [];
    throw new Error(error.message);
  }

  const paths = data.flatMap((reward) => (reward.photo_path ? [reward.photo_path] : []));
  const links = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage.from("reward-photos").createSignedUrls(paths, 60 * 60);
    for (const link of signed.data ?? []) if (link.path && link.signedUrl) links.set(link.path, link.signedUrl);
  }
  return data.map(({ reward_variants: variants, ...reward }) => ({
    ...reward,
    photoUrl: (reward.photo_path && links.get(reward.photo_path)) || null,
    variants: variants
      .filter((variant) => variant.archived_at === null)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((variant) => {
        const name = (variant.name ?? {}) as Record<string, string>;
        return { id: variant.id, name: { uz: name.uz ?? "", ru: name.ru ?? "", en: name.en ?? "", ko: name.ko ?? "" }, stock: variant.stock };
      }),
  }));
}

export type RedemptionRow = {
  id: string;
  at: string;
  student: { id: string; name: string };
  reward: string;
  /** The variant ordered, in its four languages; null for a reward without variants. */
  variant: unknown;
  cost: number;
  via: "bot" | "desk" | "app";
  status: Enums<"redemption_status">;
  note: string | null;
  handledBy: string | null;
};

/** The most requests shown on the Requests tab. */
export const REQUESTS_SHOWN = 100;

/** Reward requests: the open ones first (oldest first), then the latest closed ones. */
export async function getRedemptions(): Promise<RedemptionRow[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("redemptions")
    .select(
      "id, created_at, cost, via, status, note, student:students(id, full_name), reward:rewards(name), variant:reward_variants(name), handler:profiles!redemptions_handled_by_fkey(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(REQUESTS_SHOWN);
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return [];
    throw new Error(error.message);
  }
  const rows = data.map((row) => ({
    id: row.id,
    at: row.created_at,
    student: { id: row.student.id, name: row.student.full_name },
    reward: row.reward.name,
    variant: row.variant?.name ?? null,
    cost: row.cost,
    via: row.via as "bot" | "desk" | "app",
    status: row.status,
    note: row.note,
    handledBy: row.handler?.full_name ?? null,
  }));
  // Waiting for staff first (oldest first), then waiting to be collected, then the closed ones.
  const waiting = rows.filter((row) => row.status === "requested").reverse();
  const ready = rows.filter((row) => row.status === "ready").reverse();
  return [...waiting, ...ready, ...rows.filter((row) => row.status !== "requested" && row.status !== "ready")];
}

/** How many reward requests wait for staff: the number beside Points in the sidebar. 0 for a teacher. */
export async function getOpenRequestCount(): Promise<number> {
  // Asked on every page, from the layout: while Supabase is not configured
  // (a build without its settings) there is simply nothing waiting.
  const supabase = await createClient();
  if (!supabase) return 0;
  const { count, error } = await supabase
    .from("redemptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "requested");
  return error ? 0 : (count ?? 0);
}
