-- Bulk SMS: the owner and managers send one saved text to every active
-- student, or to the students of chosen groups. Only a saved text can be
-- sent (the SMS service delivers approved texts only), and only the owner
-- saves texts. Every SMS is a row in `messages`, like any other message.
--
-- Custom error codes: EB001 no such text · EB002 nobody to send to ·
-- EB003 no such send.

-- ───────────────────────────── Saved texts ────────────────────────────

create table public.sms_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> '' and length(name) <= 80),
  -- Uzbek is always there; a student whose language has no text gets it.
  body_uz text not null check (btrim(body_uz) <> '' and length(body_uz) <= 1000),
  body_ru text check (body_ru is null or (btrim(body_ru) <> '' and length(body_ru) <= 1000)),
  body_en text check (body_en is null or (btrim(body_en) <> '' and length(body_en) <= 1000)),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.sms_templates
  for each row execute function public.set_updated_at();

alter table public.sms_templates enable row level security;

grant select, insert, update on public.sms_templates to authenticated;

create policy sms_templates_select on public.sms_templates
  for select to authenticated
  using ((select public.is_staff()));

create policy sms_templates_insert on public.sms_templates
  for insert to authenticated
  with check ((select public.is_owner()));

create policy sms_templates_update on public.sms_templates
  for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

-- ──────────────────────────────── Sends ───────────────────────────────

create table public.sms_broadcasts (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.sms_templates (id),
  -- The text's name when it was sent.
  template_name text not null,
  -- null = every active student.
  group_ids uuid[],
  recipients integer not null check (recipients > 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.sms_broadcasts enable row level security;

grant select on public.sms_broadcasts to authenticated;

-- Written by start_bulk_sms() only.
create policy sms_broadcasts_select on public.sms_broadcasts
  for select to authenticated
  using ((select public.is_staff()));

alter table public.messages
  add column broadcast_id uuid references public.sms_broadcasts (id),
  -- When a sender took a waiting SMS to send it, so two never send the same one.
  add column claimed_at timestamptz;

create index messages_broadcast_idx on public.messages (broadcast_id, status) where broadcast_id is not null;

-- ─────────────────────────────── Functions ────────────────────────────

-- The text as it goes out: {student} and {centre} filled in, and the plain
-- apostrophes and quotes that keep a Latin SMS at 160 characters
-- (src/lib/notify/templates.ts does the same for every other SMS).
create function public.render_bulk_sms(p_body text, p_student text, p_centre text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    translate(
      replace(replace(p_body, '{student}', coalesce(p_student, '')), '{centre}', coalesce(p_centre, '')),
      'ʻʼ‘’`´“”«»–—',
      '''''''''''''""""--'
    ),
    '[ \t]{2,}', ' ', 'g'
  ));
$$;

-- Who a text would go to, and what each would get: active students (of the
-- chosen groups, or all), once each, at the parent's phone or else their own.
create function public.bulk_sms_bodies(p_template_id uuid, p_group_ids uuid[] default null)
returns table (student_id uuid, recipient text, body text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t public.sms_templates;
  centre text;
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers send bulk SMS' using errcode = '42501';
  end if;
  select * into t from public.sms_templates x where x.id = p_template_id and x.archived_at is null;
  if not found then
    raise exception 'No such text' using errcode = 'EB001';
  end if;
  select c.centre_name into centre from public.centre_settings c limit 1;
  return query
  select s.id,
         coalesce(nullif(s.parent_phone, ''), s.phone),
         public.render_bulk_sms(
           case s.language when 'ru' then coalesce(t.body_ru, t.body_uz) when 'en' then coalesce(t.body_en, t.body_uz) else t.body_uz end,
           s.full_name, centre)
  from public.students s
  where s.archived_at is null and s.status = 'active'
    and (
      p_group_ids is null
      or exists (
        select 1 from public.enrollments e
        where e.student_id = s.id and e.status = 'active' and e.group_id = any (p_group_ids)
      )
    )
  order by s.full_name, s.id;
end;
$$;

revoke execute on function public.bulk_sms_bodies(uuid, uuid[]) from public, anon;
grant execute on function public.bulk_sms_bodies(uuid, uuid[]) to authenticated;

-- Starts a send: the record of it, and one waiting SMS for each student.
-- Nothing is sent here; the CRM takes the waiting ones a few at a time.
create function public.start_bulk_sms(p_template_id uuid, p_group_ids uuid[] default null)
returns table (broadcast_id uuid, recipients integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  groups uuid[] := case when coalesce(cardinality(p_group_ids), 0) = 0 then null else p_group_ids end;
  n integer;
  name_now text;
begin
  -- bulk_sms_bodies() checks who is asking and that the text exists.
  create temp table bulk_sms_rows on commit drop as
    select * from public.bulk_sms_bodies(p_template_id, groups);
  select count(*) into n from pg_temp.bulk_sms_rows;
  if n = 0 then
    raise exception 'Nobody to send to' using errcode = 'EB002';
  end if;
  select t.name into name_now from public.sms_templates t where t.id = p_template_id;

  insert into public.sms_broadcasts (id, template_id, template_name, group_ids, recipients, created_by)
  values (new_id, p_template_id, name_now, groups, n, (select auth.uid()));
  insert into public.messages (student_id, channel, type, recipient, body, status, dedupe_key, broadcast_id)
  select r.student_id, 'sms', 'custom', r.recipient, r.body, 'queued', 'bulk:' || new_id || ':' || r.student_id, new_id
  from pg_temp.bulk_sms_rows r;
  drop table pg_temp.bulk_sms_rows;
  return query select new_id, n;
end;
$$;

revoke execute on function public.start_bulk_sms(uuid, uuid[]) from public, anon;
grant execute on function public.start_bulk_sms(uuid, uuid[]) to authenticated;

-- Takes up to p_limit waiting SMS of a send, for the caller to deliver. One
-- taken and not finished within two minutes (the sender stopped) can be
-- taken again.
create function public.claim_bulk_sms(p_broadcast_id uuid, p_limit integer default 20)
returns table (id uuid, recipient text, body text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers send bulk SMS' using errcode = '42501';
  end if;
  if not exists (select 1 from public.sms_broadcasts b where b.id = p_broadcast_id) then
    raise exception 'No such send' using errcode = 'EB003';
  end if;
  return query
  update public.messages m
  set claimed_at = now()
  where m.id in (
    select w.id from public.messages w
    where w.broadcast_id = p_broadcast_id and w.status = 'queued'
      and (w.claimed_at is null or w.claimed_at < now() - interval '2 minutes')
    order by w.created_at, w.id
    limit least(greatest(coalesce(p_limit, 20), 1), 100)
    for update skip locked
  )
  returning m.id, m.recipient, m.body;
end;
$$;

revoke execute on function public.claim_bulk_sms(uuid, integer) from public, anon;
grant execute on function public.claim_bulk_sms(uuid, integer) to authenticated;

-- The latest sends, with who sent them, to whom, and how far each got.
create function public.bulk_sms_history(p_limit integer default 10)
returns table (
  id uuid, created_at timestamptz, template_name text, group_names text[], sender text,
  recipients integer, sent integer, failed integer, waiting integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers send bulk SMS' using errcode = '42501';
  end if;
  return query
  select b.id, b.created_at, b.template_name,
         (select array_agg(g.name order by g.name) from public.groups g where g.id = any (b.group_ids)),
         (select p.full_name from public.profiles p where p.id = b.created_by),
         b.recipients,
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'sent'),
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'failed'),
         (select count(*)::integer from public.messages m where m.broadcast_id = b.id and m.status = 'queued')
  from public.sms_broadcasts b
  order by b.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 100);
end;
$$;

revoke execute on function public.bulk_sms_history(integer) from public, anon;
grant execute on function public.bulk_sms_history(integer) to authenticated;
