-- Printed student cards. docs/SPEC.md → "Student cards".
--
-- 1. A fixed code per student for the card: s2.<student_id>.<token>, the
--    token 32 hex characters kept in Vault. The owner and managers read it to
--    make the card's PDF; the owner can make a new one, after which the old
--    card no longer works. The code in the phone app (v1, new every 30
--    seconds) stays as it is; reception's scanner takes both.
--    A fixed code can be copied: that is the price of a printed card.
-- 2. The centre's address and its Telegram / Instagram line, printed on the
--    back of the card beside the centre's phone.

alter table public.students add column badge_secret_id uuid;

alter table public.centre_settings
  add column centre_address text check (centre_address is null or (btrim(centre_address) <> '' and length(centre_address) <= 120)),
  add column centre_social text check (centre_social is null or (btrim(centre_social) <> '' and length(centre_social) <= 60));

-- A new token for a student's card, replacing any old one. Internal.
create function public.student_badge_rotate(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := encode(extensions.gen_random_bytes(16), 'hex');
  secret_id uuid;
begin
  select s.badge_secret_id into secret_id from public.students s where s.id = p_student_id for update;
  if not found then
    return null;
  end if;
  if secret_id is not null and exists (select 1 from vault.decrypted_secrets v where v.id = secret_id) then
    perform vault.update_secret(secret_id, token);
  else
    secret_id := vault.create_secret(token, 'badge_student_' || p_student_id, 'Card code of a student');
    update public.students set badge_secret_id = secret_id where id = p_student_id;
  end if;
  return token;
end;
$$;

revoke execute on function public.student_badge_rotate(uuid) from public, anon, authenticated;

-- The code on a student's card, for the owner and managers to print. Made
-- the first time it is asked for.
create function public.student_badge_code(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers print cards' using errcode = '42501';
  end if;
  if not exists (select 1 from public.students s where s.id = p_student_id and s.archived_at is null) then
    raise exception 'No such student' using errcode = 'P0002';
  end if;
  select v.decrypted_secret into token
  from public.students s
  join vault.decrypted_secrets v on v.id = s.badge_secret_id
  where s.id = p_student_id;
  if token is null then
    token := public.student_badge_rotate(p_student_id);
  end if;
  return 's2.' || p_student_id::text || '.' || token;
end;
$$;

revoke execute on function public.student_badge_code(uuid) from public, anon;
grant execute on function public.student_badge_code(uuid) to authenticated;

-- The cards of a group: its active students, by name.
create function public.group_badge_codes(p_group_id uuid)
returns table (student_id uuid, full_name text, code text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers print cards' using errcode = '42501';
  end if;
  return query
  select s.id, s.full_name, public.student_badge_code(s.id)
  from public.enrollments e
  join public.students s on s.id = e.student_id and s.archived_at is null
  where e.group_id = p_group_id and e.status = 'active'
  order by s.full_name, s.id;
end;
$$;

revoke execute on function public.group_badge_codes(uuid) from public, anon;
grant execute on function public.group_badge_codes(uuid) to authenticated;

-- A new code for a lost card: the old one stops working at once. Owner only.
create function public.reissue_student_badge(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner replaces a card' using errcode = '42501';
  end if;
  if not exists (select 1 from public.students s where s.id = p_student_id and s.archived_at is null) then
    raise exception 'No such student' using errcode = 'P0002';
  end if;
  return 's2.' || p_student_id::text || '.' || public.student_badge_rotate(p_student_id);
end;
$$;

revoke execute on function public.reissue_student_badge(uuid) from public, anon;
grant execute on function public.reissue_student_badge(uuid) to authenticated;

-- A scanned code: a teacher's badge (t2, fixed), a student's card (s2, fixed)
-- or a student's code from the app (v1, new every 30 seconds). The first and
-- the last are as they were.
create or replace function public.verify_checkin(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text := lower(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  parts text[];
  student uuid;
  teacher uuid;
  step bigint;
  now_step bigint := floor(extract(epoch from now()) / 30)::bigint;
  secret text;
  expected text;
begin
  if not public.can_check_in() then
    raise exception 'Only reception checks codes' using errcode = '42501';
  end if;

  -- A teacher's badge. A handheld scanner may type it in capitals.
  parts := regexp_match(cleaned, '^t2\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([0-9a-f]{32})$');
  if parts is not null then
    teacher := parts[1]::uuid;
    select v.decrypted_secret into secret
    from public.teachers t
    join vault.decrypted_secrets v on v.id = t.qr_secret_id
    where t.id = teacher and t.archived_at is null;
    if secret is null then
      return jsonb_build_object('result', 'unknown');
    end if;
    -- An old badge, or a made-up one.
    if secret <> parts[2] then
      return jsonb_build_object('result', 'invalid');
    end if;
    return public.record_teacher_visit(teacher, 'qr');
  end if;

  -- A student's printed card. It is printed in capitals, which makes a smaller code.
  parts := regexp_match(cleaned, '^s2\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([0-9a-f]{32})$');
  if parts is not null then
    student := parts[1]::uuid;
    select v.decrypted_secret into secret
    from public.students s
    join vault.decrypted_secrets v on v.id = s.badge_secret_id
    where s.id = student and s.archived_at is null;
    if secret is null then
      return jsonb_build_object('result', 'unknown');
    end if;
    -- An old card, or a made-up one.
    if secret <> parts[2] then
      return jsonb_build_object('result', 'invalid');
    end if;
    return public.record_visit(student, 'qr');
  end if;

  parts := regexp_match(cleaned, '^v1\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([0-9]{1,12})\.([0-9a-f]{64})$');
  if parts is null then
    return jsonb_build_object('result', 'invalid');
  end if;
  student := parts[1]::uuid;
  step := parts[2]::bigint;

  select v.decrypted_secret into secret
  from public.students s
  join vault.decrypted_secrets v on v.id = s.qr_secret_id
  where s.id = student and s.archived_at is null;
  if secret is null then
    return jsonb_build_object('result', 'unknown');
  end if;

  -- The signature first: only a real code is told that it is late.
  expected := encode(extensions.hmac(convert_to('v1.' || student::text || '.' || step::text, 'UTF8'), convert_to(secret, 'UTF8'), 'sha256'), 'hex');
  if expected <> parts[3] then
    return jsonb_build_object('result', 'invalid');
  end if;
  if step > now_step then
    return jsonb_build_object('result', 'clock');
  end if;
  if step < now_step - 1 then
    return jsonb_build_object('result', 'expired');
  end if;

  return public.record_visit(student, 'qr');
end;
$$;

revoke execute on function public.verify_checkin(text) from public, anon;
grant execute on function public.verify_checkin(text) to authenticated;
