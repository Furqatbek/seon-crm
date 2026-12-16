-- SMS to parents, event by event. Five messages can go by SMS to the
-- parent's phone, each with its own switch in Settings → Notifications:
--   1. the student arrived / left (reception's scanner)
--   2. the student missed a lesson without an excuse
--   3. the notice some days before the payment day
--   4. the payment day
--   5. payment overdue
-- With a switch off, that message goes to the parent's Telegram chat instead
-- (when one is linked), as before. Everything else stays on Telegram and in
-- the student app.

alter table public.centre_settings
  add column sms_visits boolean not null default true,
  add column sms_absence boolean not null default true,
  add column sms_payment_upcoming boolean not null default true,
  add column sms_payment_due boolean not null default true,
  add column sms_payment_overdue boolean not null default true,
  -- Whether a missed lesson and the coming payment day are told at all.
  add column absence_alerts boolean not null default true,
  add column payment_upcoming_alerts boolean not null default true,
  -- How many days before the payment day the notice goes: up to three of them.
  add column payment_upcoming_days smallint[] not null default '{3}'
    check (cardinality(payment_upcoming_days) between 1 and 3 and 1 <= all (payment_upcoming_days) and 14 >= all (payment_upcoming_days)),
  -- The number parents are asked to call: {phone} in a template.
  add column centre_phone text check (centre_phone is null or centre_phone ~ '^\+998\d{9}$');

-- ─────────────── What the reminders job needs to read ─────────────
-- Called by the server with the service role only.

-- Debtors, now with the parent's name and the student's groups for the texts.
drop function public.notify_debtors();

create function public.notify_debtors()
returns table (
  student_id uuid, full_name text, parent_name text, language public.app_language,
  parent_chat_id bigint, parent_chat_language public.app_language,
  parent_phone text, phone text, debt bigint, charged_months text[], group_names text
)
language sql
stable
set search_path = ''
as $$
  select
    s.id, s.full_name, s.parent_name, s.language, p.chat_id, p.language, s.parent_phone, s.phone,
    -b.balance,
    coalesce(
      (
        select array_agg(distinct to_char(c.billing_month, 'YYYY-MM'))
        from public.charges c
        where c.student_id = s.id and c.type = 'monthly_fee' and c.archived_at is null
          and c.billing_month >= (date_trunc('month', public.tashkent_today()) - interval '1 month')::date
      ),
      '{}'
    ),
    (
      select string_agg(g.name, ', ' order by g.name)
      from public.enrollments e
      join public.groups g on g.id = e.group_id
      where e.student_id = s.id and e.status = 'active'
    )
  from public.student_balances b
  join public.students s on s.id = b.student_id
  left join public.telegram_links p on p.student_id = s.id and p.role = 'parent'
  where b.balance < 0 and s.archived_at is null and s.status <> 'left'
  order by s.id;
$$;

-- Students marked absent (not excused) at a lesson of this day that was not cancelled.
create function public.notify_absences(p_day date)
returns table (
  lesson_id uuid, group_name text, marked_at timestamptz,
  student_id uuid, full_name text, parent_name text, language public.app_language,
  parent_chat_id bigint, parent_chat_language public.app_language,
  parent_phone text, phone text
)
language sql
stable
set search_path = ''
as $$
  select l.id, g.name, coalesce(a.marked_at, a.created_at),
         s.id, s.full_name, s.parent_name, s.language, p.chat_id, p.language, s.parent_phone, s.phone
  from public.attendance a
  join public.lessons l on l.id = a.lesson_id
  join public.groups g on g.id = l.group_id
  join public.students s on s.id = a.student_id
  left join public.telegram_links p on p.student_id = s.id and p.role = 'parent'
  where a.status = 'absent' and l.lesson_date = p_day and l.status <> 'cancelled' and s.archived_at is null
  order by l.id, s.id;
$$;

-- Active students who pay a monthly fee, for the notice before the payment day.
create function public.notify_upcoming_payers()
returns table (
  student_id uuid, full_name text, parent_name text, language public.app_language,
  parent_chat_id bigint, parent_chat_language public.app_language,
  parent_phone text, phone text, group_names text
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.full_name, s.parent_name, s.language, p.chat_id, p.language, s.parent_phone, s.phone,
         string_agg(g.name, ', ' order by g.name)
  from public.students s
  join public.enrollments e on e.student_id = s.id and e.status = 'active'
  join public.groups g on g.id = e.group_id and g.archived_at is null and g.status <> 'finished' and g.monthly_fee > 0
  left join public.telegram_links p on p.student_id = s.id and p.role = 'parent'
  where s.archived_at is null and s.status = 'active'
  group by s.id, p.chat_id, p.language
  order by s.id;
$$;

revoke execute on function public.notify_debtors(), public.notify_absences(date), public.notify_upcoming_payers() from public, anon, authenticated;
grant execute on function public.notify_debtors(), public.notify_absences(date), public.notify_upcoming_payers() to service_role;

-- ───────────────────────────── The texts ──────────────────────────────
-- The owner changes them in Settings → Templates. An SMS is sent in plain
-- Latin: ʻ becomes ' on the way out.

insert into public.message_templates (type, channel, language, body) values
  ('visit_arrived', 'sms', 'uz', '{student} {centre}ga soat {time} da keldi.'),
  ('visit_arrived', 'sms', 'ru', '{student}: приход в {centre} в {time}.'),
  ('visit_arrived', 'sms', 'en', '{student} arrived at {centre} at {time}.'),
  ('visit_left', 'sms', 'uz', '{student} {centre}dan soat {time} da chiqdi.'),
  ('visit_left', 'sms', 'ru', '{student}: уход из {centre} в {time}.'),
  ('visit_left', 'sms', 'en', '{student} left {centre} at {time}.')
on conflict (type, channel, language) do nothing;

insert into public.message_templates (type, channel, language, body)
select t.type::public.message_type, c.channel::public.message_channel, t.language::public.app_language,
       -- An SMS text is kept in plain Latin: ' for ʻ and - for a dash.
       case when c.channel = 'sms' then translate(t.body, 'ʻ—', '''-') else t.body end
from (values
  ('absence', 'uz', 'Hurmatli {parent}, bugun {date} farzandingiz {student} {centre}dagi {group} darsiga sababsiz kelmadi. Agar bu xato boʻlsa, {phone} raqamiga qoʻngʻiroq qilib xabar bering.'),
  ('absence', 'ru', 'Уважаемый(ая) {parent}, сегодня, {date}, ваш ребёнок {student} без уважительной причины пропустил(а) занятие {group} в {centre}. Если это ошибка, пожалуйста, позвоните по номеру {phone}.'),
  ('absence', 'en', 'Dear {parent}, today, {date}, your child {student} missed the {group} class at {centre} without an excuse. If this is a mistake, please call {phone}.'),
  ('payment_upcoming', 'uz', 'Hurmatli {parent}, eslatma: farzandingiz {student}ning {centre}dagi {group} uchun toʻlov sanasi — {date}.'),
  ('payment_upcoming', 'ru', 'Уважаемый(ая) {parent}, напоминаем: {date} — дата оплаты за {group} в {centre} для вашего ребёнка {student}.'),
  ('payment_upcoming', 'en', 'Dear {parent}, a reminder: {date} is the payment date for {group} at {centre} for your child {student}.')
) as t (type, language, body)
cross join (values ('telegram'), ('sms')) as c (channel)
on conflict (type, channel, language) do nothing;
