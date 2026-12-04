"use server";

import { getTeacherUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type TeacherQrSecret = {
  teacherId: string;
  /** The teacher's own secret: their page makes the code from it. Nobody else is given it. */
  secret: string;
  /** The server's time when it was read, so a device whose clock is wrong still shows this moment's code. */
  serverNow: string;
};

/** The signed-in teacher's secret for their check-in code. Null for anyone else. */
export async function getTeacherQrSecret(): Promise<TeacherQrSecret | null> {
  const [supabase, user] = await Promise.all([createClient(), getTeacherUser()]);
  if (!supabase || !user) return null;
  const { data, error } = await supabase.rpc("teacher_qr_secret");
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const { teacher_id: teacherId, secret, server_now: serverNow } = data as Record<string, unknown>;
  return typeof teacherId === "string" && typeof secret === "string" && typeof serverNow === "string" ? { teacherId, secret, serverNow } : null;
}
