"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * A new code for a student's card, when one is lost: the printed card stops
 * working at once and a new one has to be made. Owner only; the database
 * refuses anyone else.
 */
export async function reissueStudentBadge(studentIdInput: unknown): Promise<{ ok: true } | { ok: false; error: "notAllowed" | "notFound" | "generic" }> {
  const studentId = z.uuid().safeParse(studentIdInput);
  if (!studentId.success) return { ok: false, error: "notFound" };
  const [supabase, user] = await Promise.all([createClient(), getCurrentUser()]);
  if (!supabase || user?.role !== "owner") return { ok: false, error: "notAllowed" };
  const { error } = await supabase.rpc("reissue_student_badge", { p_student_id: studentId.data });
  if (error) return { ok: false, error: error.code === "42501" ? "notAllowed" : error.code === "P0002" ? "notFound" : "generic" };
  refresh();
  return { ok: true };
}
