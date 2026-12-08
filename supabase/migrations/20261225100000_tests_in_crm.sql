-- What the CRM's side of topic tests needs. docs/STUDENT_APP_SPEC.md →
-- "Rules → Topic tests" and "CRM changes".

-- Settings → Points reads the three test settings (the table's columns are
-- granted one by one since 20261121100000_leaderboards.sql).
grant select (test_coins_per_correct, test_questions, test_seconds_per_question)
  on public.points_settings to authenticated;

-- Teachers can link Telegram too: when a group test is over, its teacher gets
-- the summary there. Lead alerts and the Take button stay with the owner and
-- managers.

create or replace function public.my_telegram_link()
returns table (code text, linked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.staff_link_code, p.telegram_chat_id is not null
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_active and p.role in ('owner', 'manager', 'teacher');
$$;
