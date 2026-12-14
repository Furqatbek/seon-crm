-- App logins from the centre, with one shared password
-- (docs/STUDENT_APP_SPEC.md → "Rules → App logins from the centre").
--
-- 1. app_login_settings: the shared first password. The owner sets it; the
--    owner and managers read it. Nobody else sees the table.
-- 2. profiles.must_change_password: set when staff create an app login or
--    reset its password; the app opens nothing until the person has set a
--    password of their own. It clears itself when the password changes.
-- 3. app_login_candidates(): the students who can be given a login, and why
--    the others cannot.

-- ───────────────────────── The shared password ───────────────────────

create table public.app_login_settings (
  id boolean primary key default true check (id),
  shared_password text check (shared_password is null or length(shared_password) between 8 and 72),
  updated_by uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_login_settings (id) values (true);

create trigger set_updated_at before update on public.app_login_settings
  for each row execute function public.set_updated_at();

alter table public.app_login_settings enable row level security;

revoke all on public.app_login_settings from anon, authenticated;
grant select, update (shared_password, updated_by) on public.app_login_settings to authenticated;

create policy app_login_settings_select on public.app_login_settings for select to authenticated
  using ((select public.app_role()) in ('owner', 'manager'));
create policy app_login_settings_update on public.app_login_settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- ─────────────────── "Set your own password first" ───────────────────

alter table public.profiles add column must_change_password boolean not null default false;

-- The app reads it; nobody writes it through the API.
grant select (must_change_password) on public.profiles to authenticated;

-- Only the server (the service role) sets the flag; a person cannot clear
-- their own without changing the password.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_user() and new.must_change_password is distinct from old.must_change_password then
    raise exception 'The password flag changes with the password' using errcode = '42501';
  end if;
  if public.is_api_user() and not public.is_owner() then
    if new.role is distinct from old.role
      or new.is_active is distinct from old.is_active
      or new.teacher_id is distinct from old.teacher_id
      or new.student_id is distinct from old.student_id
      or new.lead_id is distinct from old.lead_id
      or new.phone is distinct from old.phone
      or new.korean_level is distinct from old.korean_level
      or new.linked_at is distinct from old.linked_at
    then
      raise exception 'Only the owner can change roles or deactivate users'
        using errcode = '42501';
    end if;
    if old.role in ('student', 'app_user', 'kiosk') and new.full_name is distinct from old.full_name then
      raise exception 'Only staff change a name' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- A new password clears the flag. Staff set the shared password first and
-- the flag after it, so a reset leaves the flag on.
create function public.password_flag_on_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set must_change_password = false where id = new.id and must_change_password;
  return null;
end;
$$;

revoke execute on function public.password_flag_on_change() from public, anon, authenticated;

create trigger users_password_flag
after update of encrypted_password on auth.users
for each row
when (old.encrypted_password is distinct from new.encrypted_password)
execute function public.password_flag_on_change();

-- ───────────────────── Who can be given a login ──────────────────────
-- Every active or paused student without a linked app account:
--   ready         a login can be made: nobody has this phone in the app, or
--                 only a sign-up that never confirmed its SMS code (profile_id)
--   no_phone      the student has no phone of their own
--   shared_phone  another student has the same phone: link by hand
--   phone_taken   the phone belongs to another app account

create function public.app_login_candidates()
returns table (student_id uuid, full_name text, phone text, language text, state text, profile_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.app_role() is null or public.app_role() not in ('owner', 'manager') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select s.id, s.full_name::text, s.phone::text, s.language::text,
         case
           when coalesce(s.phone, '') = '' then 'no_phone'
           when (select count(*) from public.students o
                 where o.phone = s.phone and o.archived_at is null and o.status in ('active', 'paused')) > 1 then 'shared_phone'
           when taken.id is null then 'ready'
           when taken.role = 'app_user' and not taken.is_active then 'ready'
           else 'phone_taken'
         end::text,
         case when taken.role = 'app_user' and not taken.is_active then taken.id end::uuid
  from public.students s
  left join lateral (
    select p.id, p.role, p.is_active from public.profiles p where p.phone = s.phone order by p.is_active desc limit 1
  ) taken on true
  where s.archived_at is null and s.status in ('active', 'paused')
    and not exists (select 1 from public.profiles l where l.student_id = s.id)
  order by s.full_name;
end;
$$;

revoke execute on function public.app_login_candidates() from public, anon;
grant execute on function public.app_login_candidates() to authenticated;
