-- A kiosk account made in Settings → Users came out as an inactive manager.
-- Supabase Auth writes the new user first and its app metadata (where the
-- kiosk role is) in a second step, so handle_new_user() never saw the role.
-- App metadata is written by the server's key only, so it can be trusted:
-- when it says kiosk, the profile is a kiosk.

create function public.sync_kiosk_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set role = 'kiosk', is_active = true, teacher_id = null
  where id = new.id and role = 'manager';
  return new;
end;
$$;

revoke execute on function public.sync_kiosk_role() from public, anon, authenticated;

create trigger sync_kiosk_role
after update of raw_app_meta_data on auth.users
for each row
when (new.raw_app_meta_data ->> 'role' = 'kiosk' and old.raw_app_meta_data ->> 'role' is distinct from 'kiosk')
execute function public.sync_kiosk_role();

-- Kiosk accounts made before this: put right, even where the owner had
-- switched the "manager" on.
update public.profiles p
set role = 'kiosk', is_active = true, teacher_id = null
from auth.users u
where u.id = p.id and u.raw_app_meta_data ->> 'role' = 'kiosk' and p.role = 'manager';
