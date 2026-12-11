-- =====================================================================
-- 기말 과제: 공정한 온라인 퀴즈 대회 — DB 정의 (테이블, 제약, 정책, 함수)
-- Supabase SQL Editor에 통째로 붙여 넣어 실행한다.
--
-- 접근 제한 원칙
--   1) 모든 qz_ 테이블은 RLS를 켜고, anon/authenticated의 쓰기 권한을 모두 회수한다.
--   2) 읽기는 꼭 필요한 행만 정책으로 허용한다(남의 답안·정답·자료는 읽을 수 없음).
--   3) 쓰기는 오직 아래 security definer 함수(RPC)로만 하며, 함수 안에서 규칙을 검사한다.
--   4) 시각은 모두 DB 서버 시각 now()를 기준으로 한다.
-- =====================================================================

-- ---------- 테이블 ----------

create table if not exists public.qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()
);

create table if not exists public.qz_contests (
  id         uuid primary key default gen_random_uuid(),
  setter_id  uuid not null references public.qz_profiles(user_id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 100),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_at timestamptz not null default now(),
  constraint qz_contests_length check (
    ends_at - starts_at >= interval '6 minutes'
    and ends_at - starts_at <= interval '24 hours'
  )
);

-- 대회의 자료(출제자가 붙여 넣은 글). 응시자가 대회 중에 참고하지 못하도록 별도 테이블로 분리.
create table if not exists public.qz_contest_sources (
  contest_id  uuid primary key references public.qz_contests(id) on delete cascade,
  source_text text not null default '',
  updated_at  timestamptz not null default now()
);

create table if not exists public.qz_questions (
  id              uuid primary key default gen_random_uuid(),
  contest_id      uuid not null references public.qz_contests(id) on delete cascade,
  body            text not null check (char_length(btrim(body)) > 0),
  choices         text[] not null check (array_length(choices, 1) = 4),
  correct_choice  smallint not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  criterion       text not null default '',   -- 판단 기준
  evidence        text not null default '',   -- 근거 문장(자료에서 그대로)
  evidence_source text not null default '',   -- 근거의 출처
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now()
);
create index if not exists qz_questions_contest_idx on public.qz_questions(contest_id);

create table if not exists public.qz_attempts (
  id           uuid primary key default gen_random_uuid(),
  contest_id   uuid not null references public.qz_contests(id) on delete cascade,
  player_id    uuid not null references public.qz_profiles(user_id) on delete cascade,
  started_at   timestamptz not null default now(),
  submitted_at timestamptz,
  score        integer,
  is_late      boolean not null default false,
  leave_count  integer not null default 0 check (leave_count >= 0),
  constraint qz_attempts_once unique (contest_id, player_id)
);

-- 응시마다 섞은 문항 순서와 선택지 순서
create table if not exists public.qz_attempt_items (
  attempt_id   uuid not null references public.qz_attempts(id) on delete cascade,
  question_id  uuid not null references public.qz_questions(id) on delete cascade,
  position     integer not null,
  choice_order smallint[] not null check (array_length(choice_order, 1) = 4),
  primary key (attempt_id, question_id)
);

create table if not exists public.qz_responses (
  attempt_id  uuid not null references public.qz_attempts(id) on delete cascade,
  question_id uuid not null references public.qz_questions(id) on delete cascade,
  choice      smallint check (choice between 1 and 4),
  primary key (attempt_id, question_id)
);

-- ---------- 권한: 쓰기는 모두 회수, 읽기만 필요한 만큼 ----------

alter table public.qz_profiles        enable row level security;
alter table public.qz_contests        enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions       enable row level security;
alter table public.qz_attempts        enable row level security;
alter table public.qz_attempt_items   enable row level security;
alter table public.qz_responses       enable row level security;

revoke all on public.qz_profiles, public.qz_contests, public.qz_contest_sources,
  public.qz_questions, public.qz_attempts, public.qz_attempt_items, public.qz_responses
  from anon, authenticated;

grant select on public.qz_contests to anon, authenticated;
grant select on public.qz_profiles, public.qz_contest_sources, public.qz_questions,
  public.qz_attempts, public.qz_responses to authenticated;

drop policy if exists qz_profiles_select_own on public.qz_profiles;
create policy qz_profiles_select_own on public.qz_profiles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists qz_contests_select_all on public.qz_contests;
create policy qz_contests_select_all on public.qz_contests
  for select to anon, authenticated using (true);

drop policy if exists qz_sources_select_setter on public.qz_contest_sources;
create policy qz_sources_select_setter on public.qz_contest_sources
  for select to authenticated using (
    exists (select 1 from public.qz_contests c
            where c.id = contest_id and c.setter_id = auth.uid()));

drop policy if exists qz_questions_select_setter on public.qz_questions;
create policy qz_questions_select_setter on public.qz_questions
  for select to authenticated using (
    exists (select 1 from public.qz_contests c
            where c.id = contest_id and c.setter_id = auth.uid()));

drop policy if exists qz_attempts_select_own_or_setter on public.qz_attempts;
create policy qz_attempts_select_own_or_setter on public.qz_attempts
  for select to authenticated using (
    player_id = auth.uid()
    or exists (select 1 from public.qz_contests c
               where c.id = contest_id and c.setter_id = auth.uid()));

drop policy if exists qz_responses_select_own on public.qz_responses;
create policy qz_responses_select_own on public.qz_responses
  for select to authenticated using (
    exists (select 1 from public.qz_attempts a
            where a.id = attempt_id and a.player_id = auth.uid()));
-- qz_attempt_items: 정책 없음(직접 읽기 불가, 함수로만 사용)

-- ---------- 함수(RPC) ----------

-- 내부 도우미: 로그인한 사용자의 역할
create or replace function public.qz_my_role()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.qz_profiles where user_id = auth.uid();
$$;

-- 첫 로그인 뒤 역할 정하기(한 번만)
create or replace function public.qz_choose_role(p_role text, p_display_name text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요함'; end if;
  if p_role not in ('setter', 'player') then raise exception '역할이 올바르지 않음'; end if;
  if exists (select 1 from public.qz_profiles where user_id = auth.uid()) then
    raise exception '역할은 이미 정해져 바꿀 수 없음';
  end if;
  insert into public.qz_profiles(user_id, display_name, role)
  values (auth.uid(), btrim(p_display_name), p_role);
end $$;

-- 대회 개최
create or replace function public.qz_create_contest(
  p_title text, p_starts_at timestamptz, p_ends_at timestamptz, p_source text default '')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if public.qz_my_role() is distinct from 'setter' then raise exception '출제자만 대회를 개최할 수 있음'; end if;
  if p_starts_at is null or p_ends_at is null then raise exception '시각을 넣어야 함'; end if;
  if p_starts_at <= now() then raise exception '시작 시각은 지금 이후여야 함'; end if;
  if p_ends_at - p_starts_at < interval '6 minutes' or p_ends_at - p_starts_at > interval '24 hours' then
    raise exception '대회 길이는 6분 이상 24시간 이하여야 함';
  end if;
  insert into public.qz_contests(setter_id, title, starts_at, ends_at)
  values (auth.uid(), btrim(p_title), p_starts_at, p_ends_at) returning id into v_id;
  insert into public.qz_contest_sources(contest_id, source_text) values (v_id, coalesce(p_source, ''));
  return v_id;
end $$;

-- 내부 도우미: 시작 전이고 내가 개최한 대회인지 확인
create or replace function public.qz_assert_editable(p_contest uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.qz_contests;
begin
  select * into c from public.qz_contests where id = p_contest;
  if not found then raise exception '대회가 없음'; end if;
  if c.setter_id is distinct from auth.uid() then raise exception '자기가 개최한 대회만 고칠 수 있음'; end if;
  if now() >= c.starts_at then raise exception '시작한 대회는 고칠 수 없음'; end if;
end $$;

-- 대회 자료 저장
create or replace function public.qz_save_source(p_contest uuid, p_text text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.qz_assert_editable(p_contest);
  insert into public.qz_contest_sources(contest_id, source_text, updated_at)
  values (p_contest, coalesce(p_text, ''), now())
  on conflict (contest_id) do update set source_text = excluded.source_text, updated_at = now();
end $$;

-- 내부 도우미: 선택지 검사
create or replace function public.qz_clean_choices(p_choices text[])
returns text[] language plpgsql immutable set search_path = public, pg_temp as $$
declare v text[];
begin
  if p_choices is null or coalesce(array_length(p_choices, 1), 0) <> 4 then
    raise exception '선택지는 4개여야 함';
  end if;
  select array_agg(btrim(x) order by ord) into v from unnest(p_choices) with ordinality as t(x, ord);
  if exists (select 1 from unnest(v) x where x is null or x = '') then
    raise exception '선택지를 모두 채워야 함';
  end if;
  return v;
end $$;

-- 문항 초안 저장(손으로 넣은 것, AI가 만든 것 모두 초안으로 시작)
create or replace function public.qz_save_question(
  p_contest uuid, p_body text, p_choices text[], p_correct int,
  p_criterion text default '', p_evidence text default '', p_evidence_source text default '',
  p_origin text default 'manual')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  perform public.qz_assert_editable(p_contest);
  if p_body is null or btrim(p_body) = '' then raise exception '본문을 넣어야 함'; end if;
  if p_correct is null or p_correct not between 1 and 4 then raise exception '정답은 1~4여야 함'; end if;
  insert into public.qz_questions(contest_id, body, choices, correct_choice, approved,
                                  criterion, evidence, evidence_source, origin)
  values (p_contest, btrim(p_body), public.qz_clean_choices(p_choices), p_correct, false,
          coalesce(btrim(p_criterion), ''), coalesce(btrim(p_evidence), ''),
          coalesce(btrim(p_evidence_source), ''),
          case when p_origin = 'ai' then 'ai' else 'manual' end)
  returning id into v_id;
  return v_id;
end $$;

-- 초안 고치기(승인 전, 시작 전만)
create or replace function public.qz_update_question(
  p_question uuid, p_body text, p_choices text[], p_correct int,
  p_criterion text, p_evidence text, p_evidence_source text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare q public.qz_questions;
begin
  select * into q from public.qz_questions where id = p_question;
  if not found then raise exception '문항이 없음'; end if;
  perform public.qz_assert_editable(q.contest_id);
  if q.approved then raise exception '승인한 문항은 고칠 수 없음'; end if;
  if p_body is null or btrim(p_body) = '' then raise exception '본문을 넣어야 함'; end if;
  if p_correct is null or p_correct not between 1 and 4 then raise exception '정답은 1~4여야 함'; end if;
  update public.qz_questions set
    body = btrim(p_body), choices = public.qz_clean_choices(p_choices), correct_choice = p_correct,
    criterion = coalesce(btrim(p_criterion), ''), evidence = coalesce(btrim(p_evidence), ''),
    evidence_source = coalesce(btrim(p_evidence_source), '')
  where id = p_question;
end $$;

-- 초안 지우기(시작 전만)
create or replace function public.qz_delete_question(p_question uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare q public.qz_questions;
begin
  select * into q from public.qz_questions where id = p_question;
  if not found then raise exception '문항이 없음'; end if;
  perform public.qz_assert_editable(q.contest_id);
  delete from public.qz_questions where id = p_question;
end $$;

-- 초안 승인: 공고 2.5절 3번의 네 가지 조건을 검사
create or replace function public.qz_approve_question(p_question uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q public.qz_questions;
  v_source text;
  v_all text;
begin
  select * into q from public.qz_questions where id = p_question for update;
  if not found then raise exception '문항이 없음'; end if;
  perform public.qz_assert_editable(q.contest_id);
  if q.approved then raise exception '이미 승인한 문항임'; end if;

  -- 1) 선택지 4개는 서로 달라야 함
  if (select count(distinct lower(btrim(x))) from unnest(q.choices) x) <> 4 then
    raise exception '선택지 4개가 서로 달라야 함';
  end if;
  -- 2) 최상급 표현이 있으면 판단 기준 필요
  v_all := q.body || ' ' || array_to_string(q.choices, ' ');
  if v_all ~ '(가장|최초|최고|제일|최대|최소)' and btrim(q.criterion) = '' then
    raise exception '최상급 표현이 있어 판단 기준을 적어야 함';
  end if;
  -- 3) 근거 문장은 자료에 그대로 있어야 함
  select source_text into v_source from public.qz_contest_sources where contest_id = q.contest_id;
  if btrim(q.evidence) = '' then raise exception '근거 문장을 적어야 함'; end if;
  if v_source is null or strpos(v_source, btrim(q.evidence)) = 0 then
    raise exception '근거 문장이 대회 자료에 없음';
  end if;
  -- 4) 근거의 출처 필요
  if btrim(q.evidence_source) = '' then raise exception '근거의 출처를 적어야 함'; end if;

  update public.qz_questions set approved = true where id = p_question;
end $$;

-- 응시 시작(이미 시작했고 아직 안 냈으면 같은 응시를 돌려줌)
create or replace function public.qz_start_attempt(p_contest uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c public.qz_contests;
  a public.qz_attempts;
  v_count int;
  v_id uuid;
begin
  if public.qz_my_role() is distinct from 'player' then raise exception '응시자만 응시할 수 있음'; end if;
  select * into c from public.qz_contests where id = p_contest;
  if not found then raise exception '대회가 없음'; end if;
  if c.setter_id = auth.uid() then raise exception '자기가 만든 대회에는 응시할 수 없음'; end if;

  select * into a from public.qz_attempts where contest_id = p_contest and player_id = auth.uid();
  if found then
    if a.submitted_at is not null then raise exception '이미 응시하고 제출함'; end if;
    return a.id;  -- 같은 응시를 이어 풂
  end if;

  if now() < c.starts_at then raise exception '대회가 아직 시작하지 않음'; end if;
  if now() >= c.ends_at then raise exception '대회가 끝남'; end if;
  select count(*) into v_count from public.qz_questions where contest_id = p_contest and approved;
  if v_count < 5 or v_count > 20 then raise exception '승인한 문항이 5~20개일 때만 응시할 수 있음'; end if;

  begin
    insert into public.qz_attempts(contest_id, player_id) values (p_contest, auth.uid())
    returning id into v_id;
  exception when unique_violation then
    select id into v_id from public.qz_attempts where contest_id = p_contest and player_id = auth.uid();
    return v_id;
  end;

  insert into public.qz_attempt_items(attempt_id, question_id, position, choice_order)
  select v_id, q.id, row_number() over (order by random()),
         -- q.id를 참조해야 문항마다 따로 섞임(참조하지 않으면 한 번만 계산되어 모든 문항이 같은 순서가 됨)
         (select array_agg(n::smallint order by random()) from generate_series(1, 4) n where q.id is not null)
  from public.qz_questions q
  where q.contest_id = p_contest and q.approved;
  return v_id;
end $$;

-- 응시 화면 데이터(정답은 넣지 않음)
create or replace function public.qz_get_attempt(p_attempt uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare a public.qz_attempts; c public.qz_contests; v_items jsonb;
begin
  select * into a from public.qz_attempts where id = p_attempt;
  if not found or a.player_id is distinct from auth.uid() then raise exception '자기 응시만 볼 수 있음'; end if;
  select * into c from public.qz_contests where id = a.contest_id;
  select coalesce(jsonb_agg(jsonb_build_object(
           'question_id', q.id, 'position', i.position, 'body', q.body,
           'choices', (select jsonb_agg(jsonb_build_object('n', o.n, 'text', q.choices[o.n]) order by o.ord)
                       from unnest(i.choice_order) with ordinality as o(n, ord)),
           'chosen', r.choice)
         order by i.position), '[]'::jsonb)
    into v_items
  from public.qz_attempt_items i
  join public.qz_questions q on q.id = i.question_id
  left join public.qz_responses r on r.attempt_id = i.attempt_id and r.question_id = i.question_id
  where i.attempt_id = p_attempt;
  return jsonb_build_object(
    'id', a.id, 'contest_id', a.contest_id, 'title', c.title,
    'started_at', a.started_at, 'submitted_at', a.submitted_at, 'is_late', a.is_late,
    'score', a.score, 'leave_count', a.leave_count, 'now', now(),
    'deadline', a.started_at + interval '5 minutes', 'items', v_items);
end $$;

-- 답안 제출(한 번만, 제한 시간이 지나면 지각으로 0점)
create or replace function public.qz_submit_attempt(p_attempt uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.qz_attempts; v_late boolean; v_score int;
begin
  select * into a from public.qz_attempts where id = p_attempt for update;
  if not found or a.player_id is distinct from auth.uid() then raise exception '자기 응시만 낼 수 있음'; end if;
  if a.submitted_at is not null then raise exception '이미 제출함'; end if;

  insert into public.qz_responses(attempt_id, question_id, choice)
  select p_attempt, i.question_id,
         case when (p_answers ->> i.question_id::text) ~ '^[1-4]$'
              then (p_answers ->> i.question_id::text)::smallint end
  from public.qz_attempt_items i where i.attempt_id = p_attempt
  on conflict (attempt_id, question_id) do update set choice = excluded.choice;

  v_late := now() > a.started_at + interval '5 minutes';
  if v_late then
    v_score := 0;
  else
    select count(*) into v_score
    from public.qz_responses r join public.qz_questions q on q.id = r.question_id
    where r.attempt_id = p_attempt and r.choice = q.correct_choice;
  end if;

  update public.qz_attempts set submitted_at = now(), is_late = v_late, score = v_score
  where id = p_attempt;
  return jsonb_build_object('late', v_late, 'score', v_score);
end $$;

-- 응시 화면 이탈 기록
create or replace function public.qz_record_leave(p_attempt uuid)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v int;
begin
  update public.qz_attempts set leave_count = leave_count + 1
  where id = p_attempt and player_id = auth.uid() and submitted_at is null
  returning leave_count into v;
  if v is null then raise exception '기록할 수 없음'; end if;
  return v;
end $$;

-- 내 답안과 점수(정답은 공개 시각 뒤에만)
create or replace function public.qz_my_answers(p_contest uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare a public.qz_attempts; c public.qz_contests; v_reveal boolean; v_rows jsonb;
begin
  select * into c from public.qz_contests where id = p_contest;
  if not found then raise exception '대회가 없음'; end if;
  select * into a from public.qz_attempts where contest_id = p_contest and player_id = auth.uid();
  if not found or a.submitted_at is null then return null; end if;
  v_reveal := now() >= c.ends_at + interval '5 minutes';
  select coalesce(jsonb_agg(jsonb_build_object(
           'position', i.position, 'body', q.body,
           'my_choice', case when r.choice is null then null else q.choices[r.choice] end,
           'correct_choice', case when v_reveal then q.choices[q.correct_choice] end)
         order by i.position), '[]'::jsonb)
    into v_rows
  from public.qz_attempt_items i
  join public.qz_questions q on q.id = i.question_id
  left join public.qz_responses r on r.attempt_id = i.attempt_id and r.question_id = i.question_id
  where i.attempt_id = a.id;
  return jsonb_build_object('score', a.score, 'is_late', a.is_late, 'revealed', v_reveal,
                            'reveal_at', c.ends_at + interval '5 minutes', 'rows', v_rows);
end $$;

-- 순위표(제한 시간 안에 제출한 응시만, 외부인도 볼 수 있음)
create or replace function public.qz_leaderboard(p_contest uuid)
returns table(rank bigint, display_name text, score integer, elapsed integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select rank() over (order by t.score desc, t.elapsed asc), t.display_name, t.score, t.elapsed
  from (
    select p.display_name, a.score,
           floor(extract(epoch from (a.submitted_at - a.started_at)))::int as elapsed
    from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest and a.submitted_at is not null and not a.is_late
      and a.submitted_at <= a.started_at + interval '5 minutes'
  ) t
  order by 1, t.display_name;
$$;

-- 출제자용 응시 목록(화면 이탈 횟수 포함)
create or replace function public.qz_attempt_list(p_contest uuid)
returns table(display_name text, started_at timestamptz, submitted_at timestamptz,
              is_late boolean, score integer, leave_count integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.qz_contests where id = p_contest and setter_id = auth.uid()) then
    raise exception '자기가 개최한 대회의 응시 목록만 볼 수 있음';
  end if;
  return query
    select p.display_name, a.started_at, a.submitted_at, a.is_late, a.score, a.leave_count
    from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest order by a.started_at;
end $$;

-- ---------- 함수 실행 권한 ----------
revoke all on function public.qz_my_role() from public, anon, authenticated;
revoke all on function public.qz_assert_editable(uuid) from public, anon, authenticated;
revoke all on function public.qz_clean_choices(text[]) from public, anon, authenticated;

revoke all on function public.qz_choose_role(text, text) from public, anon;
revoke all on function public.qz_create_contest(text, timestamptz, timestamptz, text) from public, anon;
revoke all on function public.qz_save_source(uuid, text) from public, anon;
revoke all on function public.qz_save_question(uuid, text, text[], int, text, text, text, text) from public, anon;
revoke all on function public.qz_update_question(uuid, text, text[], int, text, text, text) from public, anon;
revoke all on function public.qz_delete_question(uuid) from public, anon;
revoke all on function public.qz_approve_question(uuid) from public, anon;
revoke all on function public.qz_start_attempt(uuid) from public, anon;
revoke all on function public.qz_get_attempt(uuid) from public, anon;
revoke all on function public.qz_submit_attempt(uuid, jsonb) from public, anon;
revoke all on function public.qz_record_leave(uuid) from public, anon;
revoke all on function public.qz_my_answers(uuid) from public, anon;
revoke all on function public.qz_attempt_list(uuid) from public, anon;
revoke all on function public.qz_leaderboard(uuid) from public;

grant execute on function public.qz_choose_role(text, text) to authenticated;
grant execute on function public.qz_create_contest(text, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.qz_save_source(uuid, text) to authenticated;
grant execute on function public.qz_save_question(uuid, text, text[], int, text, text, text, text) to authenticated;
grant execute on function public.qz_update_question(uuid, text, text[], int, text, text, text) to authenticated;
grant execute on function public.qz_delete_question(uuid) to authenticated;
grant execute on function public.qz_approve_question(uuid) to authenticated;
grant execute on function public.qz_start_attempt(uuid) to authenticated;
grant execute on function public.qz_get_attempt(uuid) to authenticated;
grant execute on function public.qz_submit_attempt(uuid, jsonb) to authenticated;
grant execute on function public.qz_record_leave(uuid) to authenticated;
grant execute on function public.qz_my_answers(uuid) to authenticated;
grant execute on function public.qz_attempt_list(uuid) to authenticated;
grant execute on function public.qz_leaderboard(uuid) to anon, authenticated;
