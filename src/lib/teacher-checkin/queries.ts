import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Enums } from "@/lib/supabase/types";

export type TeacherVisit = {
  id: string;
  kind: Enums<"visit_kind">;
  at: string;
  method: Enums<"visit_method">;
  /** On the day's first arrival: minutes after the first lesson began. */
  lateMinutes: number | null;
  scannedBy: string | null;
};

/**
 * The code on a teacher's badge, for the owner and managers to show and
 * print; made the first time it is asked for. Null when it cannot be had
 * (the migration is not applied yet, or the teacher is archived).
 */
export async function getTeacherBadgeCode(teacherId: string): Promise<string | null> {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.rpc("teacher_badge_code", { p_teacher_id: teacherId });
  return error ? null : data;
}

/**
 * When a teacher came to the centre and left it, newest first. Row Level
 * Security gives the owner and managers every teacher's, a teacher their own.
 * Empty until the migration is applied.
 */
export async function getTeacherVisits(teacherId: string): Promise<TeacherVisit[]> {
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase is not configured");
  const { data, error } = await supabase
    .from("teacher_visits")
    .select("id, kind, at, method, late_minutes, scanned_by")
    .eq("teacher_id", teacherId)
    .order("at", { ascending: false })
    .limit(200);
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return [];
    throw new Error(error.message);
  }
  const scanners = [...new Set(data.flatMap((visit) => (visit.scanned_by ? [visit.scanned_by] : [])))];
  const names = new Map<string, string>();
  if (scanners.length > 0) {
    const people = await supabase.from("profiles").select("id, full_name").in("id", scanners);
    for (const person of people.data ?? []) names.set(person.id, person.full_name);
  }
  return data.map((visit) => ({
    id: visit.id,
    kind: visit.kind,
    at: visit.at,
    method: visit.method,
    lateMinutes: visit.late_minutes,
    scannedBy: visit.scanned_by ? (names.get(visit.scanned_by) ?? null) : null,
  }));
}
