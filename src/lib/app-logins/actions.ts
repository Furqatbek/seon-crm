"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * App logins from the centre — docs/STUDENT_APP_SPEC.md → "Rules → App logins
 * from the centre". The owner sets one shared password; the owner and
 * managers make a login for every student who has none, or put one student's
 * password back to the shared one. The person must set their own password at
 * the first sign-in.
 */

export type AppLoginError = "notAllowed" | "notConfigured" | "noPassword" | "passwordLength" | "notFound" | "noPhone" | "sharedPhone" | "phoneTaken" | "generic";
export type AppLoginResult<T = unknown> = ({ ok: true } & T) | { ok: false; error: AppLoginError };

export type AppLoginSummary = {
  /** null until the owner has set one. */
  sharedPassword: string | null;
  ready: number;
  noPhone: number;
  sharedPhone: number;
  phoneTaken: number;
};

/** How many logins one call makes: each one hashes a password. */
const BATCH = 20;
const passwordSchema = z.string().min(8).max(72);

async function staff() {
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!supabase || !user || (user.role !== "owner" && user.role !== "manager")) return null;
  return { supabase, user };
}

type Candidate = { student_id: string; full_name: string; phone: string | null; language: string; state: string; profile_id: string | null };

async function sharedPassword(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>): Promise<string | null> {
  const { data } = await supabase.from("app_login_settings").select("shared_password").maybeSingle();
  return data?.shared_password ?? null;
}

/** The shared password and how many students can be given a login. */
export async function getAppLogins(): Promise<AppLoginResult<{ summary: AppLoginSummary }>> {
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const [password, candidates] = await Promise.all([sharedPassword(ctx.supabase), ctx.supabase.rpc("app_login_candidates")]);
  if (candidates.error) return { ok: false, error: "generic" };
  const count = (state: string) => candidates.data.filter((row) => row.state === state).length;
  return {
    ok: true,
    summary: { sharedPassword: password, ready: count("ready"), noPhone: count("no_phone"), sharedPhone: count("shared_phone"), phoneTaken: count("phone_taken") },
  };
}

/** The owner sets the shared password. Logins already made keep the one they were given. */
export async function setSharedPassword(input: unknown): Promise<AppLoginResult> {
  const password = passwordSchema.safeParse(input);
  if (!password.success) return { ok: false, error: "passwordLength" };
  const ctx = await staff();
  if (!ctx || ctx.user.role !== "owner") return { ok: false, error: "notAllowed" };
  const { data, error } = await ctx.supabase
    .from("app_login_settings")
    .update({ shared_password: password.data, updated_by: ctx.user.id })
    .eq("id", true)
    .select("id");
  if (error || data.length === 0) return { ok: false, error: error?.code === "42501" ? "notAllowed" : "generic" };
  refresh();
  return { ok: true };
}

/** One login with the shared password: a new account, or the sign-up that never confirmed its code. */
async function issue(admin: NonNullable<ReturnType<typeof createAdminClient>>, candidate: Candidate, password: string): Promise<boolean> {
  let profileId = candidate.profile_id;
  if (profileId) {
    const { error } = await admin.auth.admin.updateUserById(profileId, { password, phone_confirm: true });
    if (error) return false;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      phone: candidate.phone ?? undefined,
      password,
      phone_confirm: true,
      user_metadata: { full_name: candidate.full_name, language: candidate.language },
    });
    if (error || !data.user) return false;
    profileId = data.user.id;
  }
  // After the password, so that setting it does not clear the flag.
  const { error } = await admin.from("profiles").update({ must_change_password: true }).eq("id", profileId);
  return !error;
}

/**
 * Makes logins for the students who have none, a batch at a time. Returns how
 * many were made and how many are still waiting: call it again until
 * `left` is 0 or nothing more is made.
 */
export async function issueAppLogins(): Promise<AppLoginResult<{ made: number; failed: number; left: number }>> {
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "notConfigured" };
  const password = await sharedPassword(ctx.supabase);
  if (!password) return { ok: false, error: "noPassword" };
  const { data, error } = await ctx.supabase.rpc("app_login_candidates");
  if (error) return { ok: false, error: "generic" };

  const ready = data.filter((row) => row.state === "ready") as Candidate[];
  let made = 0;
  let failed = 0;
  for (const candidate of ready.slice(0, BATCH)) {
    if (await issue(admin, candidate, password)) made += 1;
    else failed += 1;
  }
  refresh();
  return { ok: true, made, failed, left: ready.length - made - failed };
}

/**
 * Student page: a login for this student, or — when the account exists — its
 * password put back to the shared one. Either way the person sets their own
 * at the next sign-in.
 */
export async function issueAppLogin(studentIdInput: unknown): Promise<AppLoginResult<{ reset: boolean }>> {
  const studentId = z.uuid().safeParse(studentIdInput);
  if (!studentId.success) return { ok: false, error: "notFound" };
  const ctx = await staff();
  if (!ctx) return { ok: false, error: "notAllowed" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "notConfigured" };
  const password = await sharedPassword(ctx.supabase);
  if (!password) return { ok: false, error: "noPassword" };

  const linked = await ctx.supabase.from("profiles").select("id").eq("student_id", studentId.data).eq("role", "student").maybeSingle();
  if (linked.data) {
    const changed = await admin.auth.admin.updateUserById(linked.data.id, { password });
    if (changed.error) return { ok: false, error: "generic" };
    const flagged = await admin.from("profiles").update({ must_change_password: true }).eq("id", linked.data.id);
    if (flagged.error) return { ok: false, error: "generic" };
    refresh();
    return { ok: true, reset: true };
  }

  const { data, error } = await ctx.supabase.rpc("app_login_candidates");
  if (error) return { ok: false, error: "generic" };
  const candidate = data.find((row) => row.student_id === studentId.data) as Candidate | undefined;
  if (!candidate) return { ok: false, error: "notFound" };
  if (candidate.state === "no_phone") return { ok: false, error: "noPhone" };
  if (candidate.state === "shared_phone") return { ok: false, error: "sharedPhone" };
  if (candidate.state !== "ready") return { ok: false, error: "phoneTaken" };
  if (!(await issue(admin, candidate, password))) return { ok: false, error: "generic" };
  refresh();
  return { ok: true, reset: false };
}
