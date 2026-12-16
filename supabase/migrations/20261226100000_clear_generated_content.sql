-- The centre now teaches from its real books (supabase/content/, loaded by
-- scripts/course-content.mjs). What was made up for testing goes out of use,
-- once: every question and every word there is at this moment, and the two
-- generated mock exams. They are archived, not deleted: matches, tests and
-- exam attempts already played keep what they showed.

update public.questions set archived_at = now(), is_active = false where archived_at is null;

update public.vocab_words set archived_at = now(), is_active = false where archived_at is null;

update public.exams set archived_at = now()
where archived_at is null
  and id in ('de400000-0000-4000-8000-000000000001', 'de400000-0000-4000-8000-000000000002');
