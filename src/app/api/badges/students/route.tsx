import { z } from "zod";

import { renderStudentCards } from "@/lib/badges/render";
import type { CardStudent } from "@/lib/badges/student-card";
import { formatPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const id = z.uuid();
/** A file name any browser keeps: Latin letters, digits and dashes. */
const fileName = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "cards";

/**
 * Student cards as a PDF, front and back per student: ?student=<id> for one,
 * ?group=<id> for a group's active students. The database gives the codes to
 * the owner and managers only; anyone else gets 403.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const student = id.safeParse(query.get("student"));
  const group = id.safeParse(query.get("group"));
  if (student.success === group.success) return new Response("Bad request", { status: 400 });

  const supabase = await createClient();
  if (!supabase) return new Response("Not configured", { status: 503 });

  let cards: CardStudent[];
  let title: string;
  if (student.success) {
    const [code, person] = await Promise.all([
      supabase.rpc("student_badge_code", { p_student_id: student.data }),
      supabase.from("students").select("full_name").eq("id", student.data).maybeSingle(),
    ]);
    if (code.error) return refused(code.error.code);
    if (!person.data) return new Response("Not found", { status: 404 });
    cards = [{ fullName: person.data.full_name, code: code.data }];
    title = person.data.full_name;
  } else {
    const [codes, found] = await Promise.all([
      supabase.rpc("group_badge_codes", { p_group_id: group.data! }),
      supabase.from("groups").select("name").eq("id", group.data!).maybeSingle(),
    ]);
    if (codes.error) return refused(codes.error.code);
    if (!found.data || codes.data.length === 0) return new Response("Not found", { status: 404 });
    cards = codes.data.map((row) => ({ fullName: row.full_name, code: row.code }));
    title = found.data.name;
  }

  const { data: centre, error } = await supabase
    .from("centre_settings")
    .select("centre_name, centre_phone, centre_address, centre_social")
    .single();
  if (error) return new Response("Not allowed", { status: 403 });

  const pdf = await renderStudentCards(
    cards,
    {
      name: centre.centre_name,
      phone: centre.centre_phone ? formatPhone(centre.centre_phone) : null,
      address: centre.centre_address,
      social: centre.centre_social,
    },
    title,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="card-${fileName(title)}.pdf"`,
      // The code on a card is a secret: never kept by a shared cache.
      "Cache-Control": "private, no-store",
    },
  });
}

function refused(code: string | undefined) {
  if (code === "P0002") return new Response("Not found", { status: 404 });
  return new Response("Not allowed", { status: 403 });
}
