-- Teachers have no app and carry a printed badge: the code on it is fixed.
-- This replaces the code a teacher's own page made every 30 seconds
-- (20261220100000_teacher_checkin.sql); everything about the visit itself,
-- the late mark and who reads the visits stays as it was.
--
-- The code: t2.<teacher_id>.<token>, the token 32 hex characters kept in
-- Vault. The owner and managers read it to print the badge; the owner can
-- make a new one, after which the old badge no longer works. Every teacher
-- who is not archived can have one, with a login or without.
-- A fixed code can be copied: that is the price of a badge.

drop trigger users_teacher_qr_secret on auth.users;
drop function public.teacher_qr_secret_on_credentials();
drop function public.teacher_qr_secret();
drop function public.teacher_qr_code_at(text, uuid, timestamptz);
drop function public.teacher_qr_secret_rotate(uuid);

-- A new token for a teacher's badge, replacing any old one. Internal.
create function public.teacher_badge_rotate(p_teacher_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := encode(extensions.gen_random_bytes(16), 'hex');
  secret_id uuid;
begin
  select t.qr_secret_id into secret_id from public.teachers t where t.id = p_teacher_id for update;
  if not found then
    return null;
  end if;
  if secret_id is not null and exists (select 1 from vault.decrypted_secrets v where v.id = secret_id) then
    perform vault.update_secret(secret_id, token);
  else
    secret_id := vault.create_secret(token, 'qr_teacher_' || p_teacher_id, 'Badge code of a teacher');
    update public.teachers set qr_secret_id = secret_id where id = p_teacher_id;
  end if;
  return token;
end;
$$;

revoke execute on function public.teacher_badge_rotate(uuid) from public, anon, authenticated;

-- The code on a teacher's badge, for the owner and managers to print. Made
-- the first time it is asked for.
create function public.teacher_badge_code(p_teacher_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
begin
  if not public.is_staff() then
    raise exception 'Only the owner and managers print badges' using errcode = '42501';
  end if;
  if not exists (select 1 from public.teachers t where t.id = p_teacher_id and t.archived_at is null) then
    raise exception 'No such teacher' using errcode = 'P0002';
  end if;
  select v.decrypted_secret into token
  from public.teachers t
  join vault.decrypted_secrets v on v.id = t.qr_secret_id
  where t.id = p_teacher_id;
  -- None yet, or one left from the code that changed every 30 seconds.
  if token is null or token !~ '^[0-9a-f]{32}$' then
    token := public.teacher_badge_rotate(p_teacher_id);
  end if;
  return 't2.' || p_teacher_id::text || '.' || token;
end;
$$;

revoke execute on function public.teacher_badge_code(uuid) from public, anon;
grant execute on function public.teacher_badge_code(uuid) to authenticated;

-- A new code for a lost badge: the old one stops working at once. Owner only.
create function public.reissue_teacher_badge(p_teacher_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner replaces a badge' using errcode = '42501';
  end if;
  if not exists (select 1 from public.teachers t where t.id = p_teacher_id and t.archived_at is null) then
    raise exception 'No such teacher' using errcode = 'P0002';
  end if;
  return 't2.' || p_teacher_id::text || '.' || public.teacher_badge_rotate(p_teacher_id);
end;
$$;

revoke execute on function public.reissue_teacher_badge(uuid) from public, anon;
grant execute on function public.reissue_teacher_badge(uuid) to authenticated;

-- A scanned code: a student's (v1, new every 30 seconds) or a teacher's
-- badge (t2, fixed). Everything about a student's code is as it was.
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
