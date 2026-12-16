"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * A new code for a teacher's badge, when one is lost: the old badge stops
 * working at once and a new one has to be printed. Owner only; the database
 * refuses anyone else.
 */
export async function reissueTeacherBadge(teacherIdInput: unknown): Promise<{ ok: true } | { ok: false; error: "notAllowed" | "notFound" | "generic" }> {
  const teacherId = z.uuid().safeParse(teacherIdInput);
  if (!teacherId.success) return { ok: false, error: "notFound" };
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!supabase || user?.role !== "owner") return { ok: false, error: "notAllowed" };
  const { error } = await supabase.rpc("reissue_teacher_badge", { p_teacher_id: teacherId.data });
  if (error) return { ok: false, error: error.code === "42501" ? "notAllowed" : error.code === "P0002" ? "notFound" : "generic" };
  refresh();
  return { ok: true };
}
