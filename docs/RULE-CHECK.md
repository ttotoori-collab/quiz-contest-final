# 규칙별로 막는 곳 (커스텀 명령어 `/check-rules` 실행 결과)

- 실행: 2026-12-12 03:10경 KST, 이 저장소 판 `48f179b` (`git log -1 --oneline` 출력: `48f179b test: 화면 이탈 시험 판정을 「부분 확인(원인 미확인)」으로 바로잡음`)
- 줄 번호는 이 판의 `db/schema.sql`(실제 DB에서 내보낸 판)과 `app/`, `components/`, `lib/` 기준
- 「확인」 칸: 이 세션에서 실제로 실행한 시험 기록 파일과 번호. 시험 기록이 없는 것은 「실행하지 않음」
  - DB = `tests/db-rules.mjs`(PGlite, 51건), UI = `tests/ui-check-2026-12-12.md`, H1 = `tests/hole-check-anon-2026-12-12.md`, H2 = `tests/hole-check-auth-2026-12-12.md`, PW = `tests/playwright-mcp-2026-12-12.md`

| 공고 | 규칙 | 서버/DB에서 막는 곳 | 화면 | 판정 | 확인 |
|---|---|---|---|---|---|
| 2.1 | 역할은 setter/player | `db/schema.sql:81` 검사 제약 | onboarding 라디오 | 서버 | DB |
| 2.1 | 역할은 처음 정한 뒤 못 바꿈 | `db/schema.sql:229`(qz_choose_role 재호출 거부), 테이블 쓰기 권한 없음 `:126` | 역할 바꾸기 화면 없음 | 서버 | DB, H2 C2·C3 |
| 2.1 | 출제자는 자기 대회에 응시 못 함 | `db/schema.sql:430`(응시자만), `:433`(자기 대회) | `app/contests/[id]/page.tsx:78-79` 출제자에게 응시 단추 없음 | 서버 | DB, H2 D5, UI 19 |
| 2.1 | 외부인은 대회 목록·화면·순위표만 | 정책 `db/schema.sql:142`(대회만 anon), 권한 `:127-129`, 순위표 함수만 anon 실행 | 로그인 칸 | 서버 | H1 A1~A16 |
| 2.2-1 | 출제자만, 자기 대회만 문항 등록·수정 | `db/schema.sql:199`(qz_assert_editable), `:261`(출제자만 개최) | 출제자 화면만 폼 | 서버 | DB, H2 D4 |
| 2.2-2 | 승인한 문항만 사용 | `db/schema.sql:444-457`(qz_start_attempt가 approved만 응시 문항으로) | | 서버 | DB, UI 8 |
| 2.2-3 | 시작 시각은 지금 이후 | `db/schema.sql:263` | | 서버 | DB |
| 2.2-3 | 대회 길이 6분~24시간 | `db/schema.sql:85`(제약), `:265` | 안내 문구 | 서버 | DB, UI 1 |
| 2.2-3 | 시작~종료 사이에만 응시 시작 | `db/schema.sql:441-442` | | 서버 | DB, UI 7 |
| 2.2-3 | 승인 문항 5~20개일 때만 응시 | `db/schema.sql:444` | | 서버 | DB |
| 2.2-3 | 시작 뒤 문항·정답·시각 변경, 추가, 삭제, 승인 금지 | `db/schema.sql:200`(시작한 대회 거부), 테이블 쓰기 권한 없음 `:126` | `app/contests/[id]/page.tsx:155, 192` 시작 뒤 폼·단추 숨김 | 서버 | DB, H2 E1~E4, UI 19 |
| 2.2-4 | 한 대회에 한 번만 응시 | `db/schema.sql:99`(unique), `:437` | | 서버 | DB, H2 C6, UI 13 |
| 2.2-4 | 새로 고침·재진입은 같은 응시 | `db/schema.sql:438`(진행 중이면 같은 응시 돌려줌) | `app/contests/[id]/page.tsx:113` 이어 풀기(start-attempt 표지 없음) | 서버 | DB, UI 9·11·14 |
| 2.2-4 | 제출한 답안은 못 고침 | `db/schema.sql:473`, qz_responses 쓰기 권한 없음 `:126` | 제출 뒤 결과만 | 서버 | DB, H2 C5 |
| 2.2-5 | 제한 시간 5분, 지각은 0점 | `db/schema.sql:479-482`(now() 기준) | 남은 시간 표시 | 서버 | DB, UI 15 |
| 2.2-5 | 지각도 제출 단추로 접수 | `db/schema.sql:463-491`(시간이 지나도 접수, is_late 기록) | `app/contests/[id]/attempt/page.tsx:57-58` 「지각」 | 서버 | UI 14·15 |
| 2.2-6 | 점수=맞힌 수, 동점은 시간 짧은 쪽, 초 버림 | `db/schema.sql:482-484`(점수), `:322, 325`(rank, floor) | | 서버 | DB, UI 12·17 |
| 2.2-7 | 문항·선택지 순서 섞기(응시자마다) | `db/schema.sql:455, 457`(random) | | 서버 | DB, UI 8·10 |
| 2.2-8 | 화면 이탈 횟수 기록, 출제자만 봄 | 기록 `db/schema.sql:369-380`(자기 응시·제출 전만), 목록 `:211`(자기 대회만) | 감지는 브라우저 `components/AttemptLive.tsx:36-54` | 기록은 서버. 감지는 브라우저일 수밖에 없음(막는 규칙 아님) | H2 C7·C8, UI 20·21(**부분 확인: 1번이 2로 기록됐을 수 있음**) |
| 2.3-1 | 공개 시각 전에는 출제자 말고 정답 못 봄 | qz_questions 정책 `db/schema.sql:144`(출제자만), `:339-349`(v_reveal) | `app/contests/[id]/my/page.tsx:40, 49` | 서버 | H1 A2·A10, H2 B2, UI 12·22 |
| 2.3-3 | 남의 답안은 끝까지 못 봄 | 정책 `db/schema.sql:147`, `:296`(qz_get_attempt 자기 것만) | | 서버 | H2 B5·C4 |
| 2.3-4 | 순위표: 제한 시간 안 제출만, 이메일 없음, 같은 순위 | `db/schema.sql:322-330`(not is_late, 5분 안, rank, display_name만) | `app/contests/[id]/leaderboard/page.tsx` | 서버 | DB, UI 17, PW 5 |
| 2.3-5 | 답안·점수·역할 변경 금지 | 테이블 쓰기 권한 전부 회수 `db/schema.sql:126` | | 서버 | H2 C1·C2, H1 A12 |
| 2.5-3 | 최상급이면 판단 기준 필요 | `db/schema.sql:172-175` | | 서버 | DB, UI 4 |
| 2.5-3 | 근거 문장이 자료에 그대로 있어야 | `db/schema.sql:179-181` | | 서버 | DB |
| 2.5-3 | 근거의 출처 필요 | `db/schema.sql:184` | | 서버 | DB |
| 2.5-3 | 선택지 4개 서로 다름 | `db/schema.sql:168-170` | | 서버 | DB, UI 5 |
| 2.6.10 | 시각 칸을 한국 시각으로 읽음 | 서버 액션 `lib/time.ts:5-12`(+09:00) | | 서버 | UI 2 |
| 2.7.1 | 오픈라우터 키·secret 키를 브라우저로 보내지 않음 | `lib/ai.ts:23`(서버에서만 읽음), secret 키는 쓰지 않음 | | 서버 | Playwright MCP `browser_evaluate`(03:04, 판 48f179b): 첫 화면 스크립트 7개, 579,583자와 HTML에서 `sk-or-`, `sb_secret_`, `OPENROUTER`, `service_role` 검색 → 「없음」 |

판정: 2장 규칙 가운데 **화면에서만 막는 「허점」은 찾지 못함.** 화면 숨김은 모두 서버/DB 검사와 함께 있음.
남은 것: 2.2-8 화면 이탈 횟수가 실제보다 많이 기록됐을 수 있음(원인 확인하지 못함). 2.7.1은 첫 화면의 스크립트만 검색함(로그인 뒤 화면의 스크립트는 검색하지 않음).
