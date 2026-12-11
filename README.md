# 공정한 온라인 퀴즈 대회 웹 앱 (기말 과제)

- 앱 주소: https://quiz-contest-final-flax.vercel.app
- 공고: `docs/기말과제공고_261204.pdf`
- 제출자: 1926 김세란

## 쓰는 법

**출제자**
1. 로그인 → 첫 화면의 「새 대회 개최」에서 이름과 시작·종료 시각(한국 시각)을 넣고 저장합니다.
2. 대회 화면에서 자료를 붙여 넣고 문항을 직접 넣거나 「AI 초안 만들기」로 초안을 만든 뒤, 근거·출처를 확인하고 승인합니다(5~20개).
3. 대회가 시작되면 같은 화면의 「응시 목록」에서 응시자마다 점수와 화면 이탈 횟수를 봅니다.

**응시자**
1. 로그인 → 첫 화면 대회 목록에서 진행 중인 대회를 엽니다.
2. 「응시 시작」을 누르고 5분 안에 모든 문항에 답해 「답안 제출」을 누릅니다(한 번만 응시).
3. 「내 답안과 점수 보기」에서 점수를 보고, 종료 시각 5분 뒤에는 정답도 봅니다.

**외부인(로그인 안 함)**
1. 첫 화면에서 대회 목록을 보고, 대회 화면에서 「순위표 보기」로 순위를 봅니다.

## 접근 제한 방식

**강의 8장 방식(Supabase 로그인과 RLS)을 기본으로, 쓰기는 DB 함수로만 하게 함.**

- 모든 `qz_` 테이블에 RLS를 켜고, `anon`·`authenticated`의 쓰기 권한(insert/update/delete)을 모두 회수했습니다.
- 읽기는 꼭 필요한 행만 허용합니다: 대회 목록은 누구나, 문항·정답·자료는 그 대회 출제자만, 응시와 답안은 본인(응시 기록은 출제자도)만.
- 쓰기(역할 정하기, 대회 개최, 문항 저장·승인, 응시 시작, 제출, 이탈 기록)는 `security definer` 함수로만 하며, 함수 안에서 공고 2장의 규칙과 서버 시각(`now()`)을 검사합니다.
- 브라우저로는 publishable 키만 내려갑니다. secret 키는 쓰지 않으며, 오픈라우터 키는 서버 환경 변수에만 둡니다.

## DB 구조(공고 2.7.3항에서 더한 것)

공고의 테이블과 열은 이름 그대로 두고 아래를 더했습니다. 전체 정의는 `db/schema.sql`.

| 테이블 | 더한 열 / 새 테이블 | 까닭 |
|---|---|---|
| `qz_contests` | `created_at` | 정렬용 |
| `qz_contest_sources` (새 테이블) | `contest_id`, `source_text`, `updated_at` | 대회의 자료. 응시자가 대회 중에 참고하지 못하도록 대회 테이블과 분리하고 출제자만 읽게 함 |
| `qz_questions` | `criterion`, `evidence`, `evidence_source`, `origin`, `created_at` | 판단 기준, 근거 문장, 근거의 출처, 손/AI 구분 |
| `qz_attempts` | `is_late`, `leave_count` | 지각 제출 표시, 화면 이탈 횟수 |
| `qz_attempt_items` (새 테이블) | `attempt_id`, `question_id`, `position`, `choice_order` | 응시마다 섞은 문항 순서와 선택지 순서 |
| `qz_profiles` | `created_at` | 기록용 |

## 문서 위치

- PRD `docs/PRD.md`, 설계 `docs/DESIGN.md`, 구현 계획 `docs/PLAN.md`, 시험 계획 `docs/TEST-PLAN.md`
- DB 규칙 시험: `npm run test:db` (`tests/db-rules.mjs`, 54건)
- 시험·점검 기록: `tests/`(화면 시험, 허점 점검, Playwright MCP, 스킬 점검), 규칙별 막는 곳 `docs/RULE-CHECK.md`, 리뷰어 검토 `docs/REVIEW-2026-12-12.md`
- 보고서: `report/`

## 처음 설정(한 번만)

1. Supabase SQL Editor에서 `db/schema.sql` 전체를 실행합니다.
2. 채점용 계정 5개를 Authentication → Users → Add user(Auto Confirm)로 만들고 `db/grader_accounts.sql`을 실행합니다.
3. 깃허브 로그인: 깃허브 OAuth App을 만들고(콜백 `https://프로젝트ID.supabase.co/auth/v1/callback`) Supabase Authentication → Providers → GitHub에 Client ID와 Secret을 넣습니다. URL Configuration의 Site URL과 Redirect URLs에 배포 주소와 `배포주소/auth/callback`을 넣습니다.
4. Vercel 환경 변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENROUTER_API_KEY`(선택 `OPENROUTER_MODEL`). 예시는 `.env.example`.
