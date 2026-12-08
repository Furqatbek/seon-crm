-- Topic tests. docs/STUDENT_APP_SPEC.md → "Rules → Topic tests".
--
-- The course is books (1A, 1B, 2A, 2B), each with topics. A test is always
-- about one topic and is one of two types:
--   topic        questions from the question bank that are tied to the topic;
--   vocabulary   built from the topic's word list: the Korean word and four
--                meanings, the wrong ones from the same topic.
--
-- Three ways to take one:
--   practice   anyone in the app, any time, any topic;
--   live       a teacher starts it for a group: one clock for everybody, from
--              the moment it is started;
--   homework   a teacher sets it for a group with a date to finish by; each
--              student's clock starts when they open it.
-- Everybody in a group test gets the same questions.
--
-- The server decides everything. A player never reads the questions, the
-- words or the answers: test_state() hands out the test without its answers,
-- and the answers only once the attempt is over.
--
-- Coins: coins per correct answer (Settings → Points).
--   group test   once, when the attempt ends;
--   practice     for the first finished attempt of each topic and type a day
--                (Tashkent); later attempts that day are practice only.
-- A student gets a points_ledger row (source test). An App user gets locked
-- coins and, the first time, the voucher (as after a first mock exam).
--
-- Errors: ET001 the topic has too little material · ET002 the group already
-- has a live test running · ET003 the test is not open to this person ·
-- ET004 the attempt is over.

create type public.test_kind as enum ('topic', 'vocabulary');
create type public.test_mode as enum ('live', 'homework');
create type public.test_status as enum ('open', 'closed');
create type public.test_attempt_status as enum ('in_progress', 'submitted', 'expired');

-- ───────────────────────── Books and topics ───────────────────────────

create table public.books (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (btrim(code) <> '' and length(code) <= 12),
  position smallint not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id),
  position smallint not null check (position between 1 and 50),
  title text not null check (btrim(title) <> '' and length(title) <= 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (book_id, position)
);

insert into public.books (code, position) values ('1A', 1), ('1B', 2), ('2A', 3), ('2B', 4);
insert into public.topics (book_id, position, title)
select b.id, n, n || '-mavzu' from public.books b cross join generate_series(1, 4) n;

alter table public.books enable row level security;
alter table public.topics enable row level security;

revoke all on public.books, public.topics from public, anon, authenticated;
grant select, insert, update on public.books, public.topics to authenticated;

-- The owner, managers and teachers read them; the owner and managers name
-- the topics. The app gets them through test_catalog().
create policy books_select on public.books for select to authenticated
  using ((select public.is_staff()) or (select public.my_teacher_id()) is not null);
create policy books_insert on public.books for insert to authenticated with check ((select public.is_staff()));
create policy books_update on public.books for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

create policy topics_select on public.topics for select to authenticated
  using ((select public.is_staff()) or (select public.my_teacher_id()) is not null);
create policy topics_insert on public.topics for insert to authenticated with check ((select public.is_staff()));
create policy topics_update on public.topics for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- A question of the bank can belong to a topic: only those are drawn for it.
alter table public.questions add column topic_id uuid references public.topics (id);
create index questions_topic_idx on public.questions (topic_id) where topic_id is not null and is_active and archived_at is null;

-- ─────────────────────────── Word lists ───────────────────────────────

create table public.vocab_words (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics (id),
  korean text not null check (btrim(korean) <> '' and length(korean) <= 80),
  meaning_uz text not null check (btrim(meaning_uz) <> '' and length(meaning_uz) <= 120),
  -- Empty = the Uzbek meaning is shown.
  meaning_ru text check (meaning_ru is null or (btrim(meaning_ru) <> '' and length(meaning_ru) <= 120)),
  meaning_en text check (meaning_en is null or (btrim(meaning_en) <> '' and length(meaning_en) <= 120)),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index vocab_words_once on public.vocab_words (topic_id, lower(btrim(korean))) where archived_at is null;

create trigger set_updated_at before update on public.vocab_words
  for each row execute function public.set_updated_at();
create trigger guard_archive before insert or update on public.vocab_words
  for each row execute function public.guard_archive();

create function public.vocab_words_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_api_user() then
    if tg_op = 'INSERT' then
      new.created_by := (select auth.uid());
    else
      new.created_by := old.created_by;
    end if;
  end if;
  new.korean := btrim(new.korean);
  new.meaning_uz := btrim(new.meaning_uz);
  new.meaning_ru := nullif(btrim(coalesce(new.meaning_ru, '')), '');
  new.meaning_en := nullif(btrim(coalesce(new.meaning_en, '')), '');
  return new;
end;
$$;

create trigger vocab_words_author before insert or update on public.vocab_words
  for each row execute function public.vocab_words_author();

alter table public.vocab_words enable row level security;

revoke all on public.vocab_words from public, anon, authenticated;
grant select, insert, update on public.vocab_words to authenticated;

-- The owner, managers and teachers keep the lists. Students and App users
-- see a word only inside a test.
create policy vocab_words_select on public.vocab_words for select to authenticated
  using ((select public.is_staff()) or ((select public.my_teacher_id()) is not null and archived_at is null));
create policy vocab_words_insert on public.vocab_words for insert to authenticated
  with check ((select public.is_staff()) or (select public.my_teacher_id()) is not null);
create policy vocab_words_update on public.vocab_words for update to authenticated
  using ((select public.is_staff()) or ((select public.my_teacher_id()) is not null and archived_at is null))
  with check ((select public.is_staff()) or (select public.my_teacher_id()) is not null);

-- ───────────────────────────── Settings ───────────────────────────────

alter table public.points_settings
  add column test_coins_per_correct integer not null default 1 check (test_coins_per_correct between 0 and 100),
  add column test_questions integer not null default 10 check (test_questions between 5 and 50),
  add column test_seconds_per_question integer not null default 30 check (test_seconds_per_question between 5 and 300);

-- ───────────────────────── Tests and attempts ─────────────────────────

-- A test a teacher gave a group.
create table public.topic_tests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id),
  topic_id uuid not null references public.topics (id),
  kind public.test_kind not null,
  mode public.test_mode not null,
  question_count integer not null check (question_count between 1 and 50),
  time_limit_sec integer not null check (time_limit_sec between 30 and 7200),
  -- The questions with their answers, as they were when the test was made.
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  coins_per_correct integer not null check (coins_per_correct between 0 and 100),
  starts_at timestamptz not null default now(),
  -- Live: the common end. Homework: the last moment to hand it in.
  due_at timestamptz not null,
  status public.test_status not null default 'open',
  closed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (due_at > starts_at)
);

create index topic_tests_group_idx on public.topic_tests (group_id, created_at desc);
create index topic_tests_open_idx on public.topic_tests (due_at) where status = 'open';

create table public.topic_test_attempts (
  id uuid primary key default gen_random_uuid(),
  -- Null = practice.
  test_id uuid references public.topic_tests (id),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid references public.students (id),
  topic_id uuid not null references public.topics (id),
  kind public.test_kind not null,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  -- { "<question index>": "<option id>" }
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  status public.test_attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  submitted_at timestamptz,
  correct integer,
  coins integer not null default 0,
  -- The coins went to locked_coins: the player was an App user.
  coins_locked boolean not null default false,
  -- This attempt was the one that paid (a later practice the same day is not).
  rewarded boolean not null default false
);

create unique index topic_test_attempts_once on public.topic_test_attempts (test_id, profile_id) where test_id is not null;
create index topic_test_attempts_profile_idx on public.topic_test_attempts (profile_id, started_at desc);
create index topic_test_attempts_open_idx on public.topic_test_attempts (deadline) where status = 'in_progress';

alter table public.topic_tests enable row level security;
alter table public.topic_test_attempts enable row level security;

-- Tests are made and taken through the functions below. The owner, managers
-- and the group's teacher read a group's tests; nobody reads attempts directly.
revoke all on public.topic_tests, public.topic_test_attempts from public, anon, authenticated;
grant select (id, group_id, topic_id, kind, mode, question_count, time_limit_sec, coins_per_correct, starts_at, due_at, status, closed_at, created_by, created_at)
  on public.topic_tests to authenticated;

create policy topic_tests_select on public.topic_tests for select to authenticated
  using ((select public.is_staff()) or public.teacher_owns_group(group_id));

-- ─────────────────────────── Building a test ──────────────────────────

-- How much a topic has for a type: active questions, or active words.
create function public.test_material(p_topic_id uuid, p_kind public.test_kind)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'topic' then (select count(*)::integer from public.questions q where q.topic_id = p_topic_id and q.is_active and q.archived_at is null)
    else (select count(*)::integer from public.vocab_words w where w.topic_id = p_topic_id and w.is_active and w.archived_at is null)
  end;
$$;

revoke execute on function public.test_material(uuid, public.test_kind) from public, anon, authenticated;

-- The fewest questions or words a topic needs before a test can be made.
create function public.test_min_material()
returns integer
language sql
immutable
set search_path = ''
as $$ select 5; $$;

-- Up to p_count questions for a topic, in random order, with their answers.
--   topic        { id, prompt, image, options: [{ id, text }], correct, explanation }
--   vocabulary   { id, prompt, options: [{ id, uz, ru, en }], correct }
-- Internal.
create function public.test_build_items(p_topic_id uuid, p_kind public.test_kind, p_count integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.topics t join public.books b on b.id = t.book_id where t.id = p_topic_id and t.is_active and b.is_active) then
    raise exception 'No such topic' using errcode = 'P0002';
  end if;
  if public.test_material(p_topic_id, p_kind) < public.test_min_material() then
    raise exception 'The topic has too little material for a test' using errcode = 'ET001';
  end if;

  if p_kind = 'topic' then
    select jsonb_agg(item) into result
    from (
      select jsonb_build_object(
        'id', q.id, 'prompt', q.text, 'image', q.image_path,
        'options', (select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text')) from jsonb_array_elements(q.options) o),
        'correct', q.correct_option_id, 'explanation', q.explanation
      ) as item
      from public.questions q
      where q.topic_id = p_topic_id and q.is_active and q.archived_at is null
      order by random()
      limit p_count
    ) picked;
  else
    select jsonb_agg(item) into result
    from (
      select jsonb_build_object(
        'id', w.id, 'prompt', w.korean, 'correct', w.id,
        'options', (
          select jsonb_agg(jsonb_build_object('id', o.id, 'uz', o.meaning_uz, 'ru', o.meaning_ru, 'en', o.meaning_en) order by random())
          from (
            select w.id, w.meaning_uz, w.meaning_ru, w.meaning_en
            union all
            (select d.id, d.meaning_uz, d.meaning_ru, d.meaning_en
             from public.vocab_words d
             where d.topic_id = p_topic_id and d.is_active and d.archived_at is null and d.id <> w.id
               and lower(d.meaning_uz) <> lower(w.meaning_uz)
             order by random()
             limit 3)
          ) o
        )
      ) as item
      from (
        select * from public.vocab_words x
        where x.topic_id = p_topic_id and x.is_active and x.archived_at is null
        order by random()
        limit p_count
      ) w
    ) picked;
  end if;
  return coalesce(result, '[]'::jsonb);
end;
$$;

revoke execute on function public.test_build_items(uuid, public.test_kind, integer) from public, anon, authenticated;

-- The test as the player sees it: no answers. p_lang picks the meanings of a
-- vocabulary test (uz when the word has none in that language). Internal.
create function public.test_public_items(p_items jsonb, p_lang text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'index', i.n - 1,
    'prompt', i.item ->> 'prompt',
    'image', i.item ->> 'image',
    'options', (
      select jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', coalesce(o ->> 'text', nullif(o ->> p_lang, ''), o ->> 'uz')))
      from jsonb_array_elements(i.item -> 'options') o
    )
  ) order by i.n), '[]'::jsonb)
  from jsonb_array_elements(p_items) with ordinality i (item, n);
$$;

-- ─────────────────────────── A group's test ───────────────────────────

-- A teacher (of the group), a manager or the owner gives the group a test.
-- p_question_count and p_time_limit_sec default to Settings → Points.
create function public.start_group_test(
  p_group_id uuid,
  p_topic_id uuid,
  p_kind public.test_kind,
  p_mode public.test_mode default 'live',
  p_question_count integer default null,
  p_time_limit_sec integer default null,
  p_due_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.points_settings;
  wanted integer;
  seconds integer;
  built jsonb;
  ends timestamptz;
  new_id uuid;
begin
  if not (public.is_staff() or public.teacher_owns_group(p_group_id)) then
    raise exception 'Only the group''s teacher, a manager or the owner gives a test' using errcode = '42501';
  end if;
  perform 1 from public.groups g where g.id = p_group_id and g.archived_at is null and g.status <> 'finished' for update;
  if not found then
    raise exception 'Group not found' using errcode = 'P0002';
  end if;

  select * into s from public.points_settings limit 1;
  wanted := coalesce(p_question_count, s.test_questions);
  if wanted not between 5 and 50 then
    raise exception 'A test has 5 to 50 questions' using errcode = '22023';
  end if;
  built := public.test_build_items(p_topic_id, p_kind, wanted);
  seconds := coalesce(p_time_limit_sec, jsonb_array_length(built) * s.test_seconds_per_question);
  if seconds not between 60 and 7200 then
    raise exception 'A test lasts 1 to 120 minutes' using errcode = '22023';
  end if;

  if p_mode = 'live' then
    if exists (select 1 from public.topic_tests t where t.group_id = p_group_id and t.mode = 'live' and t.status = 'open') then
      raise exception 'The group already has a test running' using errcode = 'ET002';
    end if;
    ends := now() + make_interval(secs => seconds);
  else
    if p_due_at is null or p_due_at < now() + interval '10 minutes' or p_due_at > now() + interval '31 days' then
      raise exception 'Homework needs a date to finish by, within a month' using errcode = '22023';
    end if;
    ends := p_due_at;
  end if;

  insert into public.topic_tests (group_id, topic_id, kind, mode, question_count, time_limit_sec, items, coins_per_correct, due_at, created_by)
  values (p_group_id, p_topic_id, p_kind, p_mode, jsonb_array_length(built), seconds, built, s.test_coins_per_correct, ends, (select auth.uid()))
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.start_group_test(uuid, uuid, public.test_kind, public.test_mode, integer, integer, timestamptz) from public, anon;
grant execute on function public.start_group_test(uuid, uuid, public.test_kind, public.test_mode, integer, integer, timestamptz) to authenticated;

-- ───────────────────────────── Grading ────────────────────────────────

-- Ends an attempt: counts the right answers and pays the coins. Internal.
create function public.test_grade(p_attempt_id uuid, p_status public.test_attempt_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.topic_test_attempts;
  t public.topic_tests;
  p public.profiles;
  rate integer;
  right_answers integer;
  earned integer;
  paid boolean := false;
  locked boolean := false;
  key text;
  today date := public.tashkent_today();
begin
  select * into a from public.topic_test_attempts x where x.id = p_attempt_id for update;
  if not found or a.status <> 'in_progress' then
    return;
  end if;

  select count(*)::integer into right_answers
  from jsonb_array_elements(a.items) with ordinality i (item, n)
  where a.answers ->> (i.n - 1)::text = i.item ->> 'correct';

  if a.test_id is not null then
    select * into t from public.topic_tests x where x.id = a.test_id;
    rate := t.coins_per_correct;
  else
    select s.test_coins_per_correct into rate from public.points_settings s limit 1;
  end if;
  earned := right_answers * coalesce(rate, 0);

  select * into p from public.profiles x where x.id = a.profile_id;
  if earned > 0 and p.role = 'student' and p.student_id is not null then
    key := case
      when a.test_id is not null then 'test:' || a.test_id || ':' || p.student_id
      else 'practice:' || a.topic_id || ':' || a.kind || ':' || p.student_id || ':' || today
    end;
    insert into public.points_ledger (student_id, delta, source, group_id, dedupe_key)
    values (p.student_id, earned, 'test', t.group_id, key)
    on conflict (dedupe_key) do nothing;
    paid := found;
  elsif earned > 0 and p.role = 'app_user' then
    -- One paying practice of a topic and type a day, as for students.
    if not exists (
      select 1 from public.topic_test_attempts x
      where x.profile_id = a.profile_id and x.topic_id = a.topic_id and x.kind = a.kind and x.rewarded
        and (x.submitted_at at time zone 'Asia/Tashkent')::date = today
    ) then
      insert into public.locked_coins (profile_id, amount) values (a.profile_id, earned);
      paid := true;
      locked := true;
    end if;
  end if;

  update public.topic_test_attempts
  set status = p_status, submitted_at = now(), correct = right_answers,
      coins = case when paid then earned else 0 end, coins_locked = locked, rewarded = paid
  where id = a.id;

  -- An App user's first finished test brings the voucher, as a first exam does.
  if p.role = 'app_user' then
    perform public.issue_voucher(p.id);
  end if;
end;
$$;

revoke execute on function public.test_grade(uuid, public.test_attempt_status) from public, anon, authenticated;

-- ─────────────────────────── Taking a test ────────────────────────────

-- Practice: any topic, any time. Returns the attempt.
create function public.start_test(p_topic_id uuid, p_kind public.test_kind)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  player record;
  s public.points_settings;
  built jsonb;
  new_id uuid;
begin
  select * into player from public.game_player();
  select * into s from public.points_settings limit 1;
  built := public.test_build_items(p_topic_id, p_kind, s.test_questions);
  insert into public.topic_test_attempts (profile_id, student_id, topic_id, kind, items, deadline)
  values (player.profile_id, player.student_id, p_topic_id, p_kind, built,
          now() + make_interval(secs => jsonb_array_length(built) * s.test_seconds_per_question))
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.start_test(uuid, public.test_kind) from public, anon;
grant execute on function public.start_test(uuid, public.test_kind) to authenticated;

-- A group's test: for a student of that group, once, while it is open.
-- Opening it again returns the same attempt.
create function public.start_assigned_test(p_test_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  player record;
  t public.topic_tests;
  existing uuid;
  new_id uuid;
begin
  select * into player from public.game_player();
  select * into t from public.topic_tests x where x.id = p_test_id for share;
  if not found or not player.is_student or not exists (
    select 1 from public.enrollments e
    where e.group_id = t.group_id and e.student_id = player.student_id and e.status = 'active'
  ) then
    raise exception 'This test is not for you' using errcode = 'ET003';
  end if;
  select x.id into existing from public.topic_test_attempts x where x.test_id = t.id and x.profile_id = player.profile_id;
  if existing is not null then
    return existing;
  end if;
  if t.status <> 'open' or t.due_at <= now() then
    raise exception 'This test is over' using errcode = 'ET003';
  end if;
  insert into public.topic_test_attempts (test_id, profile_id, student_id, topic_id, kind, items, deadline)
  values (t.id, player.profile_id, player.student_id, t.topic_id, t.kind, t.items,
          case when t.mode = 'live' then t.due_at else least(t.due_at, now() + make_interval(secs => t.time_limit_sec)) end)
  on conflict (test_id, profile_id) where test_id is not null do nothing
  returning id into new_id;
  if new_id is null then
    select x.id into new_id from public.topic_test_attempts x where x.test_id = t.id and x.profile_id = player.profile_id;
  end if;
  return new_id;
end;
$$;

revoke execute on function public.start_assigned_test(uuid) from public, anon;
grant execute on function public.start_assigned_test(uuid) to authenticated;

-- The caller's own attempt, ended first when its time has run out. Internal.
create function public.test_my_attempt(p_attempt_id uuid)
returns public.topic_test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.topic_test_attempts;
begin
  select * into a from public.topic_test_attempts x where x.id = p_attempt_id and x.profile_id = (select auth.uid());
  if not found then
    raise exception 'No such attempt' using errcode = 'P0002';
  end if;
  if a.status = 'in_progress' and a.deadline <= now() then
    perform public.test_grade(a.id, 'expired');
    select * into a from public.topic_test_attempts x where x.id = p_attempt_id;
  end if;
  return a;
end;
$$;

revoke execute on function public.test_my_attempt(uuid) from public, anon, authenticated;

-- One answer. A later answer to the same question replaces the earlier one.
create function public.answer_test(p_attempt_id uuid, p_index integer, p_option_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.topic_test_attempts;
begin
  a := public.test_my_attempt(p_attempt_id);
  if a.status <> 'in_progress' then
    raise exception 'The test is over' using errcode = 'ET004';
  end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(a.items)
    or not exists (select 1 from jsonb_array_elements(a.items -> p_index -> 'options') o where o ->> 'id' = p_option_id)
  then
    raise exception 'No such answer' using errcode = '22023';
  end if;
  update public.topic_test_attempts
  set answers = answers || jsonb_build_object(p_index::text, p_option_id)
  where id = a.id and status = 'in_progress';
end;
$$;

revoke execute on function public.answer_test(uuid, integer, text) from public, anon;
grant execute on function public.answer_test(uuid, integer, text) to authenticated;

-- Hands the test in.
create function public.finish_test(p_attempt_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.topic_test_attempts;
begin
  a := public.test_my_attempt(p_attempt_id);
  if a.status = 'in_progress' then
    perform public.test_grade(a.id, 'submitted');
  end if;
end;
$$;

revoke execute on function public.finish_test(uuid) from public, anon;
grant execute on function public.finish_test(uuid) to authenticated;

-- Everything the test screen shows. While it runs: the questions without
-- answers, the answers given and the deadline. Once it is over: the result,
-- the coins and a review with the right answers.
create function public.test_state(p_attempt_id uuid, p_lang text default 'uz')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.topic_test_attempts;
  lang text := case when p_lang in ('uz', 'ru', 'en') then p_lang when p_lang = 'ko' then 'en' else 'uz' end;
  state jsonb;
begin
  a := public.test_my_attempt(p_attempt_id);
  select jsonb_build_object(
    'attempt_id', a.id,
    'test_id', a.test_id,
    'mode', (select x.mode from public.topic_tests x where x.id = a.test_id),
    'kind', a.kind,
    'book', b.code,
    'topic', t.title,
    'status', a.status,
    'started_at', a.started_at,
    'deadline', a.deadline,
    'server_now', now(),
    'total', jsonb_array_length(a.items),
    'items', public.test_public_items(a.items, lang),
    'answers', a.answers
  ) into state
  from public.topics t join public.books b on b.id = t.book_id
  where t.id = a.topic_id;

  if a.status <> 'in_progress' then
    state := state || jsonb_build_object(
      'correct', a.correct,
      'coins', a.coins,
      'coins_locked', a.coins_locked,
      'rewarded', a.rewarded,
      'has_voucher', exists (select 1 from public.vouchers v where v.profile_id = a.profile_id and v.status = 'issued'),
      'review', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'index', i.n - 1, 'correct', i.item ->> 'correct', 'chosen', a.answers ->> (i.n - 1)::text, 'explanation', i.item ->> 'explanation'
        ) order by i.n), '[]'::jsonb)
        from jsonb_array_elements(a.items) with ordinality i (item, n)
      )
    );
  end if;
  return state;
end;
$$;

revoke execute on function public.test_state(uuid, text) from public, anon;
grant execute on function public.test_state(uuid, text) to authenticated;

-- The Game page's test part: the books with their topics and what each has,
-- whether today's practice of a topic has already paid, and the group tests
-- waiting for this student.
create function public.test_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  player record;
  s public.points_settings;
  today date := public.tashkent_today();
begin
  select * into player from public.game_player();
  select * into s from public.points_settings limit 1;
  return jsonb_build_object(
    'is_student', player.is_student,
    'questions', s.test_questions,
    'seconds_per_question', s.test_seconds_per_question,
    'coins_per_correct', s.test_coins_per_correct,
    'min_material', public.test_min_material(),
    'books', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'code', b.code,
        'topics', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', t.id, 'position', t.position, 'title', t.title,
            'questions', public.test_material(t.id, 'topic'),
            'words', public.test_material(t.id, 'vocabulary'),
            'paid_today', coalesce((
              select jsonb_agg(distinct x.kind)
              from public.topic_test_attempts x
              where x.profile_id = player.profile_id and x.topic_id = t.id and x.test_id is null and x.rewarded
                and (x.submitted_at at time zone 'Asia/Tashkent')::date = today
            ), '[]'::jsonb)
          ) order by t.position)
          from public.topics t where t.book_id = b.id and t.is_active
        ), '[]'::jsonb)
      ) order by b.position)
      from public.books b where b.is_active
    ), '[]'::jsonb),
    'assigned', coalesce((
      select jsonb_agg(jsonb_build_object(
        'test_id', x.id, 'kind', x.kind, 'mode', x.mode, 'book', b.code, 'topic', t.title, 'group', g.name,
        'question_count', x.question_count, 'time_limit_sec', x.time_limit_sec, 'due_at', x.due_at,
        'attempt_id', a.id, 'attempt_status', a.status
      ) order by x.due_at)
      from public.topic_tests x
      join public.topics t on t.id = x.topic_id
      join public.books b on b.id = t.book_id
      join public.groups g on g.id = x.group_id
      join public.enrollments e on e.group_id = x.group_id and e.student_id = player.student_id and e.status = 'active'
      left join public.topic_test_attempts a on a.test_id = x.id and a.profile_id = player.profile_id
      where player.is_student and x.status = 'open' and x.due_at > now()
        and (a.id is null or a.status = 'in_progress')
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.test_catalog() from public, anon;
grant execute on function public.test_catalog() to authenticated;

-- ───────────────────────── Results for the CRM ────────────────────────

-- A group's tests, newest first, with how many of its students handed in.
create function public.group_tests(p_group_id uuid)
returns table (
  id uuid, kind public.test_kind, mode public.test_mode, book text, topic text, question_count integer,
  time_limit_sec integer, starts_at timestamptz, due_at timestamptz, status public.test_status,
  students integer, finished integer, average_correct numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_staff() or public.teacher_owns_group(p_group_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select x.id, x.kind, x.mode, b.code, t.title, x.question_count, x.time_limit_sec, x.starts_at, x.due_at, x.status,
    (select count(*)::integer from public.enrollments e where e.group_id = x.group_id and e.status = 'active'),
    (select count(*)::integer from public.topic_test_attempts a where a.test_id = x.id and a.status <> 'in_progress'),
    (select round(avg(a.correct), 1) from public.topic_test_attempts a where a.test_id = x.id and a.status <> 'in_progress')
  from public.topic_tests x
  join public.topics t on t.id = x.topic_id
  join public.books b on b.id = t.book_id
  where x.group_id = p_group_id
  order by x.created_at desc
  limit 100;
end;
$$;

revoke execute on function public.group_tests(uuid) from public, anon;
grant execute on function public.group_tests(uuid) to authenticated;

-- One test, student by student: the group's active students and anyone else
-- who took it. state: finished | expired | in_progress | not_started.
create function public.test_results(p_test_id uuid)
returns table (student_id uuid, full_name text, state text, correct integer, total integer, coins integer, submitted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t public.topic_tests;
begin
  select * into t from public.topic_tests x where x.id = p_test_id;
  if not found then
    raise exception 'No such test' using errcode = 'P0002';
  end if;
  if not (public.is_staff() or public.teacher_owns_group(t.group_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
  select s.id, s.full_name,
    case a.status when 'submitted' then 'finished' when 'expired' then 'expired' when 'in_progress' then 'in_progress' else 'not_started' end,
    a.correct, t.question_count, a.coins, a.submitted_at
  from public.students s
  left join public.topic_test_attempts a on a.test_id = t.id and a.student_id = s.id
  where s.id in (
    select e.student_id from public.enrollments e where e.group_id = t.group_id and e.status = 'active'
    union
    select x.student_id from public.topic_test_attempts x where x.test_id = t.id
  )
  order by s.full_name, s.id;
end;
$$;

revoke execute on function public.test_results(uuid) from public, anon;
grant execute on function public.test_results(uuid) to authenticated;

-- ─────────────────────────── When time is up ──────────────────────────

-- Ends the attempts whose time has run out and closes the group tests that
-- are due. A live test also closes as soon as every student of the group has
-- handed it in. Returns how many tests were closed. Run every minute.
create function public.close_due_tests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  a record;
  closed integer;
begin
  for a in
    select x.id from public.topic_test_attempts x
    where x.status = 'in_progress' and x.deadline <= now()
    order by x.deadline
    for update skip locked
  loop
    perform public.test_grade(a.id, 'expired');
  end loop;

  update public.topic_tests t
  set status = 'closed', closed_at = now()
  where t.status = 'open'
    and (
      t.due_at <= now()
      or (
        t.mode = 'live'
        and exists (select 1 from public.enrollments e where e.group_id = t.group_id and e.status = 'active')
        and not exists (
          select 1 from public.enrollments e
          where e.group_id = t.group_id and e.status = 'active'
            and not exists (
              select 1 from public.topic_test_attempts x
              where x.test_id = t.id and x.student_id = e.student_id and x.status <> 'in_progress'
            )
        )
      )
    );
  get diagnostics closed = row_count;
  return closed;
end;
$$;

revoke execute on function public.close_due_tests() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('close-due-tests', '* * * * *', 'select public.close_due_tests()');
  end if;
end;
$$;

-- ───────────────────────────── Messages ───────────────────────────────

-- A test was given, or a test is over: the database asks the app to tell
-- people, the way a game challenge does (20261211100100_game_invite_push.sql).
-- Without pg_net or the two secrets nothing is sent, and the test itself is
-- never held up.
create function public.topic_test_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_url text;
  secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    return null;
  end if;
  select ds.decrypted_secret into app_url from vault.decrypted_secrets ds where ds.name = 'app_url';
  select ds.decrypted_secret into secret from vault.decrypted_secrets ds where ds.name = 'cron_secret';
  if coalesce(app_url, '') = '' or coalesce(secret, '') = '' then
    return null;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using rtrim(app_url, '/') || '/api/tests/push',
          jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
          jsonb_build_object('test_id', new.id, 'event', case when tg_op = 'INSERT' then 'assigned' else 'closed' end);
  return null;
exception when others then
  return null;
end;
$$;

revoke execute on function public.topic_test_push() from public, anon, authenticated;

create trigger topic_tests_assigned_push
after insert on public.topic_tests
for each row execute function public.topic_test_push();

create trigger topic_tests_closed_push
after update of status on public.topic_tests
for each row when (old.status = 'open' and new.status = 'closed')
execute function public.topic_test_push();
