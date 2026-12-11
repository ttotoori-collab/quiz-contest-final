-- =====================================================================
-- 기말 과제: 공정한 온라인 퀴즈 대회 — DB 정의(마감 판)
-- Supabase MCP(execute_sql)로 실제 DB(szedadonmqobxpticrlc)의 현재 상태를 읽어 내보낸 것
-- 내보낸 때: 2026-12-12 02:40 KST (03:25 qz_save_source, qz_choose_role 고친 뒤 두 함수 다시 내보냄)
-- 내용: 테이블, 제약, 인덱스, RLS, 테이블 권한, 정책, 함수, 함수 실행 권한 (qz_ 만)
--
-- 접근 제한 원칙
--   1) 모든 qz_ 테이블은 RLS를 켜고, anon/authenticated에는 SELECT만 필요한 곳에 줌(쓰기 권한 없음).
--   2) 읽기는 정책으로 필요한 행만 허용(남의 답안·정답·자료는 읽을 수 없음).
--   3) 쓰기는 security definer 함수(RPC)로만 하며, 함수 안에서 공고 2장의 규칙을 검사함.
--   4) 시각은 모두 DB 서버 시각 now()를 기준으로 함.
-- =====================================================================

-- ---------- 테이블 ----------

create table public.qz_profiles (
  user_id uuid not null,
  display_name text not null,
  role text not null,
  created_at timestamp with time zone default now() not null
);

create table public.qz_contests (
  id uuid default gen_random_uuid() not null,
  setter_id uuid not null,
  title text not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  created_at timestamp with time zone default now() not null
);

create table public.qz_contest_sources (
  contest_id uuid not null,
  source_text text default ''::text not null,
  updated_at timestamp with time zone default now() not null
);

create table public.qz_questions (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  body text not null,
  choices text[] not null,
  correct_choice smallint not null,
  approved boolean default false not null,
  criterion text default ''::text not null,
  evidence text default ''::text not null,
  evidence_source text default ''::text not null,
  origin text default 'manual'::text not null,
  created_at timestamp with time zone default now() not null
);

create table public.qz_attempts (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  player_id uuid not null,
  started_at timestamp with time zone default now() not null,
  submitted_at timestamp with time zone,
  score integer,
  is_late boolean default false not null,
  leave_count integer default 0 not null
);

create table public.qz_attempt_items (
  attempt_id uuid not null,
  question_id uuid not null,
  position integer not null,
  choice_order smallint[] not null
);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint
);

-- ---------- 제약 ----------

alter table public.qz_profiles add constraint qz_profiles_pkey PRIMARY KEY (user_id);
alter table public.qz_profiles add constraint qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.qz_profiles add constraint qz_profiles_display_name_check CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 40)));
alter table public.qz_profiles add constraint qz_profiles_role_check CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text])));

alter table public.qz_contests add constraint qz_contests_pkey PRIMARY KEY (id);
alter table public.qz_contests add constraint qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES qz_profiles(user_id) ON DELETE CASCADE;
alter table public.qz_contests add constraint qz_contests_length CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval)));
alter table public.qz_contests add constraint qz_contests_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 100)));

alter table public.qz_contest_sources add constraint qz_contest_sources_pkey PRIMARY KEY (contest_id);
alter table public.qz_contest_sources add constraint qz_contest_sources_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE;

alter table public.qz_questions add constraint qz_questions_pkey PRIMARY KEY (id);
alter table public.qz_questions add constraint qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE;
alter table public.qz_questions add constraint qz_questions_body_check CHECK ((char_length(btrim(body)) > 0));
alter table public.qz_questions add constraint qz_questions_choices_check CHECK ((array_length(choices, 1) = 4));
alter table public.qz_questions add constraint qz_questions_correct_choice_check CHECK (((correct_choice >= 1) AND (correct_choice <= 4)));
alter table public.qz_questions add constraint qz_questions_origin_check CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text])));

alter table public.qz_attempts add constraint qz_attempts_pkey PRIMARY KEY (id);
alter table public.qz_attempts add constraint qz_attempts_once UNIQUE (contest_id, player_id);
alter table public.qz_attempts add constraint qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE;
alter table public.qz_attempts add constraint qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES qz_profiles(user_id) ON DELETE CASCADE;
alter table public.qz_attempts add constraint qz_attempts_leave_count_check CHECK ((leave_count >= 0));

alter table public.qz_attempt_items add constraint qz_attempt_items_pkey PRIMARY KEY (attempt_id, question_id);
alter table public.qz_attempt_items add constraint qz_attempt_items_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id) ON DELETE CASCADE;
alter table public.qz_attempt_items add constraint qz_attempt_items_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id) ON DELETE CASCADE;
alter table public.qz_attempt_items add constraint qz_attempt_items_choice_order_check CHECK ((array_length(choice_order, 1) = 4));

alter table public.qz_responses add constraint qz_responses_pkey PRIMARY KEY (attempt_id, question_id);
alter table public.qz_responses add constraint qz_responses_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id) ON DELETE CASCADE;
alter table public.qz_responses add constraint qz_responses_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id) ON DELETE CASCADE;
alter table public.qz_responses add constraint qz_responses_choice_check CHECK (((choice >= 1) AND (choice <= 4)));

create index qz_questions_contest_idx on public.qz_questions using btree (contest_id);

-- ---------- RLS ----------
alter table public.qz_profiles enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_attempt_items enable row level security;
alter table public.qz_responses enable row level security;

-- ---------- 테이블 권한(anon/authenticated) ----------
revoke all on public.qz_profiles, public.qz_contests, public.qz_contest_sources, public.qz_questions, public.qz_attempts, public.qz_attempt_items, public.qz_responses from anon, authenticated;
grant select on public.qz_attempts to authenticated;
grant select on public.qz_contest_sources to authenticated;
grant select on public.qz_contests to anon;
grant select on public.qz_contests to authenticated;
grant select on public.qz_profiles to authenticated;
grant select on public.qz_questions to authenticated;
grant select on public.qz_responses to authenticated;

-- ---------- 정책 ----------
create policy qz_attempts_select_own_or_setter on public.qz_attempts for SELECT to authenticated using (((player_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_attempts.contest_id) AND (c.setter_id = auth.uid()))))));
create policy qz_sources_select_setter on public.qz_contest_sources for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = auth.uid())))));
create policy qz_contests_select_all on public.qz_contests for SELECT to anon, authenticated using (true);
create policy qz_profiles_select_own on public.qz_profiles for SELECT to authenticated using ((user_id = auth.uid()));
create policy qz_questions_select_setter on public.qz_questions for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = auth.uid())))));
create policy qz_responses_select_own on public.qz_responses for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM qz_attempts a
  WHERE ((a.id = qz_responses.attempt_id) AND (a.player_id = auth.uid())))));

-- ---------- 함수 ----------
CREATE OR REPLACE FUNCTION public.qz_approve_question(p_question uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_assert_editable(p_contest uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c public.qz_contests;
begin
  select * into c from public.qz_contests where id = p_contest;
  if not found then raise exception '대회가 없음'; end if;
  if c.setter_id is distinct from auth.uid() then raise exception '자기가 개최한 대회만 고칠 수 있음'; end if;
  if now() >= c.starts_at then raise exception '시작한 대회는 고칠 수 없음'; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.qz_attempt_list(p_contest uuid)
 RETURNS TABLE(display_name text, started_at timestamp with time zone, submitted_at timestamp with time zone, is_late boolean, score integer, leave_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not exists (select 1 from public.qz_contests where id = p_contest and setter_id = auth.uid()) then
    raise exception '자기가 개최한 대회의 응시 목록만 볼 수 있음';
  end if;
  return query
    select p.display_name, a.started_at, a.submitted_at, a.is_late, a.score, a.leave_count
    from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest order by a.started_at;
end $function$;

CREATE OR REPLACE FUNCTION public.qz_choose_role(p_role text, p_display_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then raise exception '로그인이 필요함'; end if;
  if p_role not in ('setter', 'player') then raise exception '역할이 올바르지 않음'; end if;
  if strpos(coalesce(p_display_name, ''), '@') > 0 then raise exception '표시 이름에 이메일을 쓸 수 없음'; end if;
  if exists (select 1 from public.qz_profiles where user_id = auth.uid()) then
    raise exception '역할은 이미 정해져 바꿀 수 없음';
  end if;
  insert into public.qz_profiles(user_id, display_name, role)
  values (auth.uid(), btrim(p_display_name), p_role);
end $function$;

CREATE OR REPLACE FUNCTION public.qz_clean_choices(p_choices text[])
 RETURNS text[]
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_create_contest(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_source text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_delete_question(p_question uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare q public.qz_questions;
begin
  select * into q from public.qz_questions where id = p_question;
  if not found then raise exception '문항이 없음'; end if;
  perform public.qz_assert_editable(q.contest_id);
  delete from public.qz_questions where id = p_question;
end $function$;

CREATE OR REPLACE FUNCTION public.qz_get_attempt(p_attempt uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_leaderboard(p_contest uuid)
 RETURNS TABLE(rank bigint, display_name text, score integer, elapsed integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select rank() over (order by t.score desc, t.elapsed asc), t.display_name, t.score, t.elapsed
  from (
    select p.display_name, a.score,
           floor(extract(epoch from (a.submitted_at - a.started_at)))::int as elapsed
    from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest and a.submitted_at is not null and not a.is_late
      and a.submitted_at <= a.started_at + interval '5 minutes'
  ) t
  order by 1, t.display_name;
$function$;

CREATE OR REPLACE FUNCTION public.qz_my_answers(p_contest uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_my_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select role from public.qz_profiles where user_id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.qz_record_leave(p_attempt uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v int;
begin
  update public.qz_attempts set leave_count = leave_count + 1
  where id = p_attempt and player_id = auth.uid() and submitted_at is null
  returning leave_count into v;
  if v is null then raise exception '기록할 수 없음'; end if;
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.qz_save_question(p_contest uuid, p_body text, p_choices text[], p_correct integer, p_criterion text DEFAULT ''::text, p_evidence text DEFAULT ''::text, p_evidence_source text DEFAULT ''::text, p_origin text DEFAULT 'manual'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_save_source(p_contest uuid, p_text text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.qz_assert_editable(p_contest);
  if exists (
    select 1 from public.qz_questions q
    where q.contest_id = p_contest and q.approved
      and strpos(coalesce(p_text, ''), btrim(q.evidence)) = 0
  ) then
    raise exception '승인한 문항의 근거 문장이 새 자료에 없음';
  end if;
  insert into public.qz_contest_sources(contest_id, source_text, updated_at)
  values (p_contest, coalesce(p_text, ''), now())
  on conflict (contest_id) do update set source_text = excluded.source_text, updated_at = now();
end $function$;

CREATE OR REPLACE FUNCTION public.qz_start_attempt(p_contest uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_submit_attempt(p_attempt uuid, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.qz_update_question(p_question uuid, p_body text, p_choices text[], p_correct integer, p_criterion text, p_evidence text, p_evidence_source text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;

-- ---------- 함수 실행 권한 ----------
revoke all on function public.qz_approve_question(p_question uuid) from public, anon, authenticated;
grant execute on function public.qz_approve_question(p_question uuid) to authenticated;
revoke all on function public.qz_assert_editable(p_contest uuid) from public, anon, authenticated;
revoke all on function public.qz_attempt_list(p_contest uuid) from public, anon, authenticated;
grant execute on function public.qz_attempt_list(p_contest uuid) to authenticated;
revoke all on function public.qz_choose_role(p_role text, p_display_name text) from public, anon, authenticated;
grant execute on function public.qz_choose_role(p_role text, p_display_name text) to authenticated;
revoke all on function public.qz_clean_choices(p_choices text[]) from public, anon, authenticated;
revoke all on function public.qz_create_contest(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_source text) from public, anon, authenticated;
grant execute on function public.qz_create_contest(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone, p_source text) to authenticated;
revoke all on function public.qz_delete_question(p_question uuid) from public, anon, authenticated;
grant execute on function public.qz_delete_question(p_question uuid) to authenticated;
revoke all on function public.qz_get_attempt(p_attempt uuid) from public, anon, authenticated;
grant execute on function public.qz_get_attempt(p_attempt uuid) to authenticated;
revoke all on function public.qz_leaderboard(p_contest uuid) from public, anon, authenticated;
grant execute on function public.qz_leaderboard(p_contest uuid) to anon, authenticated;
revoke all on function public.qz_my_answers(p_contest uuid) from public, anon, authenticated;
grant execute on function public.qz_my_answers(p_contest uuid) to authenticated;
revoke all on function public.qz_my_role() from public, anon, authenticated;
revoke all on function public.qz_record_leave(p_attempt uuid) from public, anon, authenticated;
grant execute on function public.qz_record_leave(p_attempt uuid) to authenticated;
revoke all on function public.qz_save_question(p_contest uuid, p_body text, p_choices text[], p_correct integer, p_criterion text, p_evidence text, p_evidence_source text, p_origin text) from public, anon, authenticated;
grant execute on function public.qz_save_question(p_contest uuid, p_body text, p_choices text[], p_correct integer, p_criterion text, p_evidence text, p_evidence_source text, p_origin text) to authenticated;
revoke all on function public.qz_save_source(p_contest uuid, p_text text) from public, anon, authenticated;
grant execute on function public.qz_save_source(p_contest uuid, p_text text) to authenticated;
revoke all on function public.qz_start_attempt(p_contest uuid) from public, anon, authenticated;
grant execute on function public.qz_start_attempt(p_contest uuid) to authenticated;
revoke all on function public.qz_submit_attempt(p_attempt uuid, p_answers jsonb) from public, anon, authenticated;
grant execute on function public.qz_submit_attempt(p_attempt uuid, p_answers jsonb) to authenticated;
revoke all on function public.qz_update_question(p_question uuid, p_body text, p_choices text[], p_correct integer, p_criterion text, p_evidence text, p_evidence_source text) from public, anon, authenticated;
grant execute on function public.qz_update_question(p_question uuid, p_body text, p_choices text[], p_correct integer, p_criterion text, p_evidence text, p_evidence_source text) to authenticated;
