-- Teachers at the reception scanner. A teacher with a login shows a code
-- from their own page (My groups → My QR code); reception scans it like a
-- student's, and the arrival or leaving is written down. A record only: it
-- changes no lesson, no attendance and no pay.
--
-- 1. A secret per teacher, kept in Vault: made when the teacher first opens
--    the page, replaced when their password changes. teacher_qr_secret()
--    hands it to that signed-in teacher and nobody else.
-- 2. The code: t1.<teacher_id>.<time_step>.<signature>, built like a
--    student's (20261209100000_qr_checkin.sql) with its own first part.
-- 3. verify_checkin(code) now takes both kinds. For a teacher: the first scan
--    of the Tashkent day is Arrived, the next Left, and so on; a repeat within
--    2 minutes changes nothing. The first arrival of the day after the
--    teacher's first lesson has started is marked late, with the minutes.
--    Its answer carries "who": "teacher".
-- 4. teacher_visits: the owner and managers read them all, a teacher their own.

alter table public.teachers add column qr_secret_id uuid;

create table public.teacher_visits (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id),
  kind public.visit_kind not null,
  at timestamptz not null default now(),
  method public.visit_method not null,
  -- On the day's first arrival: how long after the first lesson's start. Null = in time, or not an arrival.
  late_minutes integer check (late_minutes is null or late_minutes > 0),
  scanned_by uuid references public.profiles (id) on delete set null
);

create index teacher_visits_teacher_idx on public.teacher_visits (teacher_id, at desc);

alter table public.teacher_visits enable row level security;

grant select on public.teacher_visits to authenticated;

-- Written by record_teacher_visit() only.
create policy teacher_visits_select on public.teacher_visits
  for select to authenticated
  using ((select public.is_staff()) or teacher_id = (select public.my_teacher_id()));

-- ─────────────────────────── The secret ───────────────────────────────

-- A new secret for a teacher, replacing any old one. Internal.
create function public.teacher_qr_secret_rotate(p_teacher_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  secret text := encode(extensions.gen_random_bytes(32), 'hex');
  secret_id uuid;
begin
  select t.qr_secret_id into secret_id from public.teachers t where t.id = p_teacher_id for update;
  if not found then
    return null;
  end if;
  if secret_id is not null and exists (select 1 from vault.decrypted_secrets v where v.id = secret_id) then
    perform vault.update_secret(secret_id, secret);
  else
    secret_id := vault.create_secret(secret, 'qr_teacher_' || p_teacher_id, 'QR check-in secret of a teacher');
    update public.teachers set qr_secret_id = secret_id where id = p_teacher_id;
  end if;
  return secret;
end;
$$;

revoke execute on function public.teacher_qr_secret_rotate(uuid) from public, anon, authenticated;

-- A new password replaces the secret: a code from a browser that was signed
-- in before the change stops working.
create function public.teacher_qr_secret_on_credentials()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  teacher uuid;
begin
  select p.teacher_id into teacher from public.profiles p where p.id = new.id and p.role = 'teacher';
  if teacher is not null and exists (select 1 from public.teachers t where t.id = teacher and t.qr_secret_id is not null) then
    perform public.teacher_qr_secret_rotate(teacher);
  end if;
  return null;
end;
$$;

revoke execute on function public.teacher_qr_secret_on_credentials() from public, anon, authenticated;

create trigger users_teacher_qr_secret
after update of encrypted_password on auth.users
for each row
when (old.encrypted_password is distinct from new.encrypted_password)
execute function public.teacher_qr_secret_on_credentials();

-- The signed-in teacher's own id and secret, and the server's time, so a
-- browser whose clock is wrong still shows a code for this moment.
create function public.teacher_qr_secret()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  teacher uuid := public.my_teacher_id();
  secret text;
begin
  if teacher is null or not exists (select 1 from public.teachers t where t.id = teacher and t.archived_at is null) then
    raise exception 'Check-in codes are for teachers with a login' using errcode = '42501';
  end if;
  select v.decrypted_secret into secret
  from public.teachers t
  join vault.decrypted_secrets v on v.id = t.qr_secret_id
  where t.id = teacher;
  if secret is null then
    secret := public.teacher_qr_secret_rotate(teacher);
  end if;
  return jsonb_build_object('teacher_id', teacher, 'secret', secret, 'server_now', now());
end;
$$;

revoke execute on function public.teacher_qr_secret() from public, anon;
grant execute on function public.teacher_qr_secret() to authenticated;

-- The code a teacher's page shows at a moment, given the secret. The browser
-- computes the same thing; tests compare the two. Internal.
create function public.teacher_qr_code_at(p_secret text, p_teacher_id uuid, p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select payload || '.' || encode(extensions.hmac(convert_to(payload, 'UTF8'), convert_to(p_secret, 'UTF8'), 'sha256'), 'hex')
  from (select 't1.' || p_teacher_id::text || '.' || floor(extract(epoch from p_at) / 30)::bigint::text as payload) code;
$$;

revoke execute on function public.teacher_qr_code_at(text, uuid, timestamptz) from public, anon, authenticated;

-- ─────────────────────────── The visit ────────────────────────────────

-- Writes the teacher's visit and describes it for the reception screen: who,
-- Arrived or Left, today's lessons, and how late the day's first arrival is. Internal.
create function public.record_teacher_visit(p_teacher_id uuid, p_method public.visit_method)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  teacher record;
  last_visit record;
  today date := (now() at time zone 'Asia/Tashkent')::date;
  day_start timestamptz := (today::timestamp at time zone 'Asia/Tashkent');
  visit_id uuid;
  visit_kind public.visit_kind;
  visit_at timestamptz := now();
  repeat boolean := false;
  first_lesson timestamptz;
  late integer;
begin
  -- One scan at a time per teacher: two scanners cannot both write Arrived.
  select t.id, t.full_name into teacher from public.teachers t where t.id = p_teacher_id and t.archived_at is null for update;
  if not found then
    return jsonb_build_object('result', 'unknown');
  end if;

  select v.id, v.kind, v.at, v.late_minutes into last_visit
  from public.teacher_visits v
  where v.teacher_id = p_teacher_id and v.at >= day_start
  order by v.at desc, v.id desc
  limit 1;

  if found and last_visit.at > now() - interval '2 minutes' then
    repeat := true;
    visit_id := last_visit.id;
    visit_kind := last_visit.kind;
    visit_at := last_visit.at;
    late := last_visit.late_minutes;
  else
    visit_kind := case when found and last_visit.kind = 'arrived' then 'left' else 'arrived' end;
    -- Late: the day's first arrival, after the start of the teacher's first lesson that was not cancelled.
    if not found then
      select min((l.lesson_date + l.start_time) at time zone 'Asia/Tashkent') into first_lesson
      from public.lessons l
      where l.teacher_id = p_teacher_id and l.lesson_date = today and l.status <> 'cancelled';
      if first_lesson is not null and visit_at >= first_lesson + interval '1 minute' then
        late := floor(extract(epoch from visit_at - first_lesson) / 60)::integer;
      end if;
    end if;
    insert into public.teacher_visits (teacher_id, kind, at, method, late_minutes, scanned_by)
    values (p_teacher_id, visit_kind, visit_at, p_method, late, (select auth.uid()))
    returning id into visit_id;
  end if;

  return jsonb_build_object(
    'who', 'teacher',
    'result', visit_kind,
    'repeat', repeat,
    'visit_id', visit_id,
    'at', visit_at,
    'late_minutes', late,
    'teacher', jsonb_build_object('id', teacher.id, 'full_name', teacher.full_name),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'group', g.name, 'start_time', to_char(l.start_time, 'HH24:MI'),
        'end_time', to_char(l.start_time + make_interval(mins => g.duration_min), 'HH24:MI'),
        'room', r.number, 'exam', l.kind = 'exam'
      ) order by l.start_time, g.name)
      from public.lessons l
      join public.groups g on g.id = l.group_id and g.archived_at is null
      left join public.rooms r on r.id = g.room_id
      where l.teacher_id = teacher.id and l.lesson_date = today and l.status <> 'cancelled'
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.record_teacher_visit(uuid, public.visit_method) from public, anon, authenticated;

-- A scanned code, a student's (v1) or a teacher's (t1). Everything about a
-- student's code is as it was.
create or replace function public.verify_checkin(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  parts text[];
  person uuid;
  step bigint;
  now_step bigint := floor(extract(epoch from now()) / 30)::bigint;
  secret text;
  expected text;
  is_teacher boolean;
begin
  if not public.can_check_in() then
    raise exception 'Only reception checks codes' using errcode = '42501';
  end if;

  -- A handheld scanner may type the code in capitals and end it with Enter.
  parts := regexp_match(lower(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')), '^(v1|t1)\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([0-9]{1,12})\.([0-9a-f]{64})$');
  if parts is null then
    return jsonb_build_object('result', 'invalid');
  end if;
  is_teacher := parts[1] = 't1';
  person := parts[2]::uuid;
  step := parts[3]::bigint;

  if is_teacher then
    -- A teacher whose login was taken away has no code.
    select v.decrypted_secret into secret
    from public.teachers t
    join vault.decrypted_secrets v on v.id = t.qr_secret_id
    where t.id = person and t.archived_at is null
      and exists (select 1 from public.profiles p where p.teacher_id = t.id and p.role = 'teacher' and p.is_active);
  else
    select v.decrypted_secret into secret
    from public.students s
    join vault.decrypted_secrets v on v.id = s.qr_secret_id
    where s.id = person and s.archived_at is null;
  end if;
  if secret is null then
    return jsonb_build_object('result', 'unknown');
  end if;

  -- The signature first: only a real code is told that it is late.
  expected := encode(extensions.hmac(convert_to(parts[1] || '.' || person::text || '.' || step::text, 'UTF8'), convert_to(secret, 'UTF8'), 'sha256'), 'hex');
  if expected <> parts[4] then
    return jsonb_build_object('result', 'invalid');
  end if;
  if step > now_step then
    return jsonb_build_object('result', 'clock');
  end if;
  if step < now_step - 1 then
    return jsonb_build_object('result', 'expired');
  end if;

  if is_teacher then
    return public.record_teacher_visit(person, 'qr');
  end if;
  return public.record_visit(person, 'qr');
end;
$$;

revoke execute on function public.verify_checkin(text) from public, anon;
grant execute on function public.verify_checkin(text) to authenticated;
