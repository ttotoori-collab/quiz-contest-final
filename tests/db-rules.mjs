// DB 규칙 시험: 실제 Supabase 대신 PGlite(브라우저·Node용 Postgres)에 db/schema.sql을 올려 규칙을 시험한다.
// 실행: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const db = new PGlite();
const schemaPath = process.argv[2];

await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
`);
await db.exec(fs.readFileSync(schemaPath, 'utf8'));

const U = {
  s1: '00000000-0000-0000-0000-000000000001',
  s2: '00000000-0000-0000-0000-000000000002',
  p1: '00000000-0000-0000-0000-000000000011',
  p2: '00000000-0000-0000-0000-000000000012',
  p3: '00000000-0000-0000-0000-000000000013',
};
for (const id of Object.values(U)) await db.query('insert into auth.users(id) values ($1)', [id]);

let pass = 0, fail = 0;
async function as(user, sql, params = []) {
  // 한 트랜잭션 안에서 역할과 사용자를 바꿔 실행
  return db.transaction(async (tx) => {
    if (user) {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
      await tx.query('set local role authenticated');
    } else {
      await tx.query(`select set_config('request.jwt.claim.sub', '', true)`);
      await tx.query('set local role anon');
    }
    return tx.query(sql, params);
  });
}
async function ok(name, fn) {
  try { const r = await fn(); pass++; console.log('PASS', name); return r; }
  catch (e) { fail++; console.log('FAIL', name, '-', e.message); }
}
async function bad(name, fn, expect) {
  try { await fn(); fail++; console.log('FAIL (허용됨)', name); }
  catch (e) {
    if (expect && !e.message.includes(expect)) { fail++; console.log('FAIL (다른 오류)', name, '-', e.message); }
    else { pass++; console.log('PASS (막힘)', name, '-', e.message); }
  }
}

// 역할
await ok('출제자1 역할', () => as(U.s1, `select qz_choose_role('setter','출제자1')`));
await ok('출제자2 역할', () => as(U.s2, `select qz_choose_role('setter','출제자2')`));
for (const [k, n] of [['p1', '응시자1'], ['p2', '응시자2'], ['p3', '응시자3']])
  await ok(`${n} 역할`, () => as(U[k], `select qz_choose_role('player',$1)`, [n]));
await bad('역할 다시 정하기', () => as(U.p1, `select qz_choose_role('setter','x')`), '이미');
await bad('역할 직접 수정', () => as(U.p1, `update qz_profiles set role='setter' where user_id=$1`, [U.p1]));
await bad('외부인 역할 정하기', () => as(null, `select qz_choose_role('setter','x')`));
await db.query(`insert into auth.users(id) values ('00000000-0000-0000-0000-000000000099')`);
await bad('표시 이름에 이메일', () => as('00000000-0000-0000-0000-000000000099', `select qz_choose_role('player','someone@example.com')`), '이메일');

// 대회 개최
const future = await ok('출제자 대회 개최(미래)', () => as(U.s1,
  `select qz_create_contest('미래 대회', now()+interval '1 hour', now()+interval '2 hour', '서울은 한국의 수도이다. 에베레스트는 세계에서 가장 높은 산이다.') as id`));
const fid = future.rows[0].id;
await bad('응시자 대회 개최', () => as(U.p1, `select qz_create_contest('x', now()+interval '1 hour', now()+interval '2 hour')`), '출제자만');
await bad('과거 시작 시각', () => as(U.s1, `select qz_create_contest('x', now()-interval '1 minute', now()+interval '1 hour')`), '지금 이후');
await bad('5분짜리 대회', () => as(U.s1, `select qz_create_contest('x', now()+interval '1 hour', now()+interval '65 minutes')`), '6분');
await bad('25시간 대회', () => as(U.s1, `select qz_create_contest('x', now()+interval '1 hour', now()+interval '26 hour')`), '24시간');
await bad('대회 직접 insert', () => as(U.s1, `insert into qz_contests(setter_id,title,starts_at,ends_at) values ($1,'x',now()+interval '1 hour',now()+interval '2 hour')`, [U.s1]));

// 문항 저장과 승인 규칙
const save = (u, body, ch, c, crit, ev, src) => as(u,
  `select qz_save_question($1,$2,$3,$4,$5,$6,$7) as id`, [fid, body, ch, c, crit, ev, src]);
await bad('남의 대회에 문항', () => save(U.s2, 'q', ['a', 'b', 'c', 'd'], 1, '', '', ''), '자기가');
await bad('응시자가 문항', () => save(U.p1, 'q', ['a', 'b', 'c', 'd'], 1, '', '', ''), '자기가');
const q1 = (await save(U.s1, '한국의 수도는?', ['서울', '부산', '대구', '인천'], 1, '', '서울은 한국의 수도이다.', '교과서 p.1')).rows[0].id;
const qDup = (await save(U.s1, '중복?', ['서울', '서울', '대구', '인천'], 1, '', '서울은 한국의 수도이다.', '교과서')).rows[0].id;
const qNoEv = (await save(U.s1, '근거 없음?', ['a', 'b', 'c', 'd'], 1, '', '', '교과서')).rows[0].id;
const qWrongEv = (await save(U.s1, '근거 틀림?', ['a', 'b', 'c', 'd'], 1, '', '자료에 없는 문장', '교과서')).rows[0].id;
const qSup = (await save(U.s1, '세계에서 가장 높은 산은?', ['에베레스트', 'K2', '백두산', '한라산'], 1, '', '에베레스트는 세계에서 가장 높은 산이다.', '지리책')).rows[0].id;
const qNoSrc = (await save(U.s1, '출처 없음?', ['서울', '부산', '대구', '인천'], 1, '', '서울은 한국의 수도이다.', '')).rows[0].id;
const approve = (u, id) => as(u, `select qz_approve_question($1)`, [id]);
await ok('정상 문항 승인', () => approve(U.s1, q1));
await bad('선택지 중복 승인', () => approve(U.s1, qDup), '서로 달라야');
await bad('근거 없음 승인', () => approve(U.s1, qNoEv), '근거 문장');
await bad('근거가 자료에 없음 승인', () => approve(U.s1, qWrongEv), '자료에 없음');
await bad('최상급 기준 없음 승인', () => approve(U.s1, qSup), '최상급');
await bad('출처 없음 승인', () => approve(U.s1, qNoSrc), '출처');
await bad('남이 승인', () => approve(U.s2, q1), '자기가');
// 리뷰어 지적(12/12): 승인한 뒤 근거가 빠지도록 자료를 바꾸면 막아야 함
await bad('승인 뒤 근거가 빠진 자료로 교체', () => as(U.s1, `select qz_save_source($1, '전혀 다른 자료')`, [fid]), '새 자료에 없음');
await ok('승인 뒤 근거를 남긴 채 자료 늘리기', () => as(U.s1, `select qz_save_source($1, '서울은 한국의 수도이다. 에베레스트는 세계에서 가장 높은 산이다. 덧붙인 문장.')`, [fid]));
await bad('승인 직접 update', () => as(U.s1, `update qz_questions set approved=true where id=$1`, [qSup]));

// 읽기 권한
const r1 = await as(U.p1, `select count(*)::int n from qz_questions`);
console.log(r1.rows[0].n === 0 ? 'PASS 응시자는 문항 직접 못 읽음' : 'FAIL 응시자가 문항을 읽음'); r1.rows[0].n === 0 ? pass++ : fail++;
await bad('외부인 문항 읽기', () => as(null, `select * from qz_questions`));
const r2 = await as(U.p1, `select count(*)::int n from qz_contest_sources`);
console.log(r2.rows[0].n === 0 ? 'PASS 응시자는 자료 못 읽음' : 'FAIL 응시자가 자료를 읽음'); r2.rows[0].n === 0 ? pass++ : fail++;
const r3 = await as(U.s2, `select count(*)::int n from qz_questions`);
console.log(r3.rows[0].n === 0 ? 'PASS 다른 출제자는 문항 못 읽음' : 'FAIL 다른 출제자가 문항을 읽음'); r3.rows[0].n === 0 ? pass++ : fail++;
const r4 = await as(null, `select count(*)::int n from qz_contests`);
console.log(r4.rows[0].n >= 1 ? 'PASS 외부인 대회 목록 읽음' : 'FAIL 외부인 대회 목록'); r4.rows[0].n >= 1 ? pass++ : fail++;
await bad('외부인 프로필 읽기', () => as(null, `select * from qz_profiles`));

// 진행 중인 대회(관리자 권한으로 직접 만듦)
const run = await db.query(`insert into qz_contests(setter_id,title,starts_at,ends_at)
  values ($1,'진행 대회', now()-interval '1 minute', now()+interval '1 hour') returning id`, [U.s1]);
const rid = run.rows[0].id;
await db.query(`insert into qz_contest_sources(contest_id, source_text) values ($1,'')`, [rid]);
await bad('시작한 대회에 문항 추가', () => as(U.s1, `select qz_save_question($1,'q',array['a','b','c','d'],1)`, [rid]), '시작한');
await bad('승인 문항 4개에서 응시', async () => {
  for (let i = 0; i < 4; i++) await db.query(`insert into qz_questions(contest_id,body,choices,correct_choice,approved) values ($1,$2,array['가','나','다','라'],${(i % 4) + 1},true)`, [rid, `문항${i}`]);
  return as(U.p1, `select qz_start_attempt($1)`, [rid]);
}, '5~20');
await db.query(`insert into qz_questions(contest_id,body,choices,correct_choice,approved) values ($1,'문항4',array['가','나','다','라'],1,true)`, [rid]);
await bad('출제자 응시', () => as(U.s1, `select qz_start_attempt($1)`, [rid]), '응시자만');
await bad('외부인 응시', () => as(null, `select qz_start_attempt($1)`, [rid]));
await bad('미래 대회 응시', () => as(U.p1, `select qz_start_attempt($1)`, [fid]), '시작하지');
const a1 = (await as(U.p1, `select qz_start_attempt($1) as id`, [rid])).rows[0].id;
const a1b = (await as(U.p1, `select qz_start_attempt($1) as id`, [rid])).rows[0].id;
console.log(a1 === a1b ? 'PASS 다시 시작하면 같은 응시' : 'FAIL 새 응시가 생김'); a1 === a1b ? pass++ : fail++;
const orders = (await db.query(`select choice_order::text o from qz_attempt_items where attempt_id=$1`, [a1])).rows.map(r => r.o);
console.log('선택지 순서들:', orders.join(' '));
console.log(new Set(orders).size > 1 ? 'PASS 문항마다 선택지 순서가 다름' : 'WARN 모든 선택지 순서가 같음(우연일 수도)');
const ga = (await as(U.p1, `select qz_get_attempt($1) as j`, [a1])).rows[0].j;
const s = JSON.stringify(ga);
console.log(!s.includes('correct') ? 'PASS 응시 화면에 정답 없음' : 'FAIL 응시 화면에 정답 있음'); !s.includes('correct') ? pass++ : fail++;
await bad('남의 응시 보기', () => as(U.p2, `select qz_get_attempt($1)`, [a1]), '자기');
await ok('이탈 기록', () => as(U.p1, `select qz_record_leave($1)`, [a1]));
await bad('남의 이탈 기록', () => as(U.p2, `select qz_record_leave($1)`, [a1]));
await bad('응시 직접 insert', () => as(U.p2, `insert into qz_attempts(contest_id,player_id) values ($1,$2)`, [rid, U.p2]));
await bad('점수 직접 update', () => as(U.p1, `update qz_attempts set score=99 where id=$1`, [a1]));
const answers = Object.fromEntries(ga.items.map(it => [it.question_id, 1]));
const sub = (await as(U.p1, `select qz_submit_attempt($1,$2) as j`, [a1, answers])).rows[0].j;
console.log('제출 결과', sub);
await bad('다시 제출', () => as(U.p1, `select qz_submit_attempt($1,$2)`, [a1, answers]), '이미');
await bad('제출 뒤 재응시', () => as(U.p1, `select qz_start_attempt($1)`, [rid]), '이미');
await bad('답안 직접 수정', () => as(U.p1, `update qz_responses set choice=2 where attempt_id=$1`, [a1]));
const my = (await as(U.p1, `select qz_my_answers($1) as j`, [rid])).rows[0].j;
const myS = JSON.stringify(my.rows);
console.log(my.revealed === false && !myS.includes('"correct_choice":"') ? 'PASS 공개 전 정답 숨김' : 'FAIL 공개 전 정답 보임'); (my.revealed === false && !myS.includes('"correct_choice":"')) ? pass++ : fail++;

// 지각
const a2 = (await as(U.p2, `select qz_start_attempt($1) as id`, [rid])).rows[0].id;
await db.query(`update qz_attempts set started_at = now()-interval '5 minutes 15 seconds' where id=$1`, [a2]);
const ga2 = (await as(U.p2, `select qz_get_attempt($1) as j`, [a2])).rows[0].j;
const sub2 = (await as(U.p2, `select qz_submit_attempt($1,$2) as j`, [a2, Object.fromEntries(ga2.items.map(it => [it.question_id, 1]))])).rows[0].j;
console.log(sub2.late && sub2.score === 0 ? 'PASS 지각 0점' : 'FAIL 지각 처리'); (sub2.late && sub2.score === 0) ? pass++ : fail++;

// 동점(같은 점수·같은 시간)
const a3 = (await as(U.p3, `select qz_start_attempt($1) as id`, [rid])).rows[0].id;
const ga3 = (await as(U.p3, `select qz_get_attempt($1) as j`, [a3])).rows[0].j;
await as(U.p3, `select qz_submit_attempt($1,$2)`, [a3, Object.fromEntries(ga3.items.map(it => [it.question_id, 1]))]);
await db.query(`update qz_attempts set started_at = submitted_at - interval '30.7 seconds' where id in ($1,$2)`, [a1, a3]);
const lb = (await as(null, `select * from qz_leaderboard($1)`, [rid])).rows;
console.log('순위표', lb);
console.log(lb.length === 2 && lb[0].rank == 1 && lb[1].rank == 1 && lb[0].elapsed === 30 ? 'PASS 순위표(지각 제외, 동점 같은 순위, 초 버림)' : 'FAIL 순위표'); (lb.length === 2 && lb[0].rank == 1 && lb[1].rank == 1 && lb[0].elapsed === 30) ? pass++ : fail++;
const al = (await as(U.s1, `select * from qz_attempt_list($1)`, [rid])).rows;
console.log('응시 목록', al.map(r => [r.display_name, r.leave_count, r.is_late]));
await bad('응시자가 응시 목록', () => as(U.p1, `select * from qz_attempt_list($1)`, [rid]), '자기가');
await bad('다른 출제자가 응시 목록', () => as(U.s2, `select * from qz_attempt_list($1)`, [rid]), '자기가');
const ra = await as(U.p1, `select count(*)::int n from qz_responses`);
console.log('응시자1이 읽을 수 있는 답안 수', ra.rows[0].n, '(자기 것 5개여야 함)');
ra.rows[0].n === 5 ? pass++ : fail++;

console.log(`\n합계: 통과 ${pass}, 실패 ${fail}`);
