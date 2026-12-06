-- What the two demo accounts need and a new centre does not have yet: a
-- reward to order, an open lesson to book, and the coins programme on.
-- Adds nothing when the centre already has its own. Run before
-- store_review.sql (deploy/vps*/demo.sh do the same):
--   psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/demo_extras.sql

insert into public.rewards (name, cost, stock)
select 'Demo notebook', 40, 20
where not exists (select 1 from public.rewards r where r.is_active and r.archived_at is null and r.cost <= 100);

insert into public.open_lesson_slots (title, korean_level, weekday, start_time, seats)
select 'Demo open lesson', null, 6, '11:00', 12
where not exists (select 1 from public.open_lesson_slots s where s.is_active and s.archived_at is null);

-- Coins are shown and earned only while the programme is on.
update public.points_settings set enabled = true where not enabled;
