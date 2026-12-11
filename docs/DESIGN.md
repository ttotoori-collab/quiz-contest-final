# 설계

## 구조
- Next.js 16(App Router) + Vercel. 화면은 서버 컴포넌트, 변경은 서버 액션(`app/actions.ts`).
- Supabase Auth(깃허브 OAuth + 이메일·비밀번호), Postgres + RLS.
- 서버는 publishable 키와 로그인 사용자의 세션으로만 DB에 접근한다. secret 키는 쓰지 않는다.

## 접근 제한(강의 8장 방식 + DB 함수)
- 모든 `qz_` 테이블: RLS 켬, anon/authenticated의 쓰기 권한 회수.
- 읽기 정책: 대회(누구나), 프로필(본인), 자료·문항(그 대회 출제자), 응시(본인·출제자), 답안(본인), 응시 문항 순서(정책 없음 → 함수로만).
- 쓰기: `security definer` 함수만. 함수가 역할, 소유, 시각, 횟수, 승인 조건을 검사한다.
- 함수 실행 권한: 순위표만 anon 허용, 나머지는 authenticated만, 내부 도우미는 아무도 직접 실행 못 함.

## DB(ER)
```
auth.users 1─1 qz_profiles(user_id, display_name, role)
qz_profiles 1─N qz_contests(setter_id)
qz_contests 1─1 qz_contest_sources(contest_id, source_text)
qz_contests 1─N qz_questions(contest_id, body, choices, correct_choice, approved, criterion, evidence, evidence_source, origin)
qz_contests 1─N qz_attempts(contest_id, player_id, started_at, submitted_at, score, is_late, leave_count)  [unique(contest_id, player_id)]
qz_attempts 1─N qz_attempt_items(attempt_id, question_id, position, choice_order)
qz_attempts 1─N qz_responses(attempt_id, question_id, choice)
```

## 화면
| 경로 | 내용 |
|---|---|
| `/` | 로그인 칸(로그인 전), 대회 목록(전체), 새 대회 개최 링크(출제자) |
| `/login` | 로그인 칸 |
| `/onboarding` | 첫 로그인 뒤 역할·표시 이름 정하기 |
| `/contests/new` | 대회 개최 |
| `/contests/[id]` | 대회 정보, 순위표 링크 / 출제자: 자료, AI 초안, 문항 넣기, 초안 카드(승인), 응시 목록 / 응시자: 응시 시작·이어 풀기·내 답안 링크 |
| `/contests/[id]/attempt` | 문항 전체(섞인 순서), 남은 시간, 이탈 횟수, 제출 |
| `/contests/[id]/my` | 내 점수, 내가 고른 것, (공개 뒤) 정답 |
| `/contests/[id]/leaderboard` | 순위표 |

## 시각
- 규칙 검사는 모두 DB `now()`.
- 시각 칸 값에 시간대가 없으면 한국 시각(+09:00)으로 읽는다(`lib/time.ts`). Vercel은 UTC로 돌기 때문.
