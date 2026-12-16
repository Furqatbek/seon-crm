-- The centre's website: one public page (docs/SPEC.md → "Landing page").
-- The owner writes it in Settings → Website; visitors read it only through
-- landing_page(), and only while it is published.

create table public.landing_settings (
  -- Exactly one row can exist.
  singleton boolean primary key default true check (singleton),
  published boolean not null default false,
  -- The lead form shown on the page (Leads → Forms). It is shown while it is live.
  form_id uuid references public.lead_forms (id),
  -- { "hero_title" | "hero_subtitle" | "address" | "hours": { "uz", "ru", "en", "ko" } }
  texts jsonb not null default '{}'::jsonb check (jsonb_typeof(texts) = 'object'),
  -- [{ "title": {…}, "text": {…}, "price": whole soʻm a month or null }]
  courses jsonb not null default '[]'::jsonb check (jsonb_typeof(courses) = 'array' and jsonb_array_length(courses) <= 12),
  -- [{ "name": "…", "role": {…}, "photo_path": "<file in landing-photos>" or null }]
  teachers jsonb not null default '[]'::jsonb check (jsonb_typeof(teachers) = 'array' and jsonb_array_length(teachers) <= 12),
  -- [{ "name": "…", "text": {…} }]
  results jsonb not null default '[]'::jsonb check (jsonb_typeof(results) = 'array' and jsonb_array_length(results) <= 12),
  phone text check (phone is null or phone ~ '^\+998\d{9}$'),
  telegram text check (telegram is null or telegram ~ '^[A-Za-z0-9_]{4,32}$'),
  instagram text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  latitude numeric(9, 6) check (latitude is null or latitude between -90 and 90),
  longitude numeric(9, 6) check (longitude is null or longitude between -180 and 180),
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);

insert into public.landing_settings default values;

create trigger set_updated_at before update on public.landing_settings
  for each row execute function public.set_updated_at();

alter table public.landing_settings enable row level security;

create policy landing_settings_select on public.landing_settings
  for select to authenticated using ((select public.is_owner()));

create policy landing_settings_update on public.landing_settings
  for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

grant select on public.landing_settings to authenticated;
grant update (published, form_id, texts, courses, teachers, results, phone, telegram, instagram, latitude, longitude, updated_by)
  on public.landing_settings to authenticated;

-- What a visitor's browser is given: the page while it is published. The
-- owner gets it unpublished too, to look before publishing.
create function public.landing_page()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'published', l.published,
    'centre_name', (select c.centre_name from public.centre_settings c),
    'form_slug', (select f.slug from public.lead_forms f where f.id = l.form_id and f.status = 'live' and f.archived_at is null),
    'texts', l.texts, 'courses', l.courses, 'teachers', l.teachers, 'results', l.results,
    'phone', l.phone, 'telegram', l.telegram, 'instagram', l.instagram,
    'latitude', l.latitude, 'longitude', l.longitude
  )
  from public.landing_settings l
  where l.published or (select public.is_owner());
$$;

revoke all on function public.landing_page() from public;
grant execute on function public.landing_page() to anon, authenticated, service_role;

-- Teachers' photos on the page. Public: the page is. Only the owner writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('landing-photos', 'landing-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy landing_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'landing-photos' and (select public.is_owner()));

create policy landing_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'landing-photos' and (select public.is_owner()));
