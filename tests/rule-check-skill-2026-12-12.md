# 스킬 `.claude/skills/rule-check` 실행 기록 (2026-12-12 03:32경 KST)

1. `git log -1 --oneline` → `e0b59e1 docs: 사례 3에 고친 커밋 번호 기록` (리뷰어 지적을 고친 뒤의 판)
2. `docs/TEST-PLAN.md` 3절의 항목마다 요청을 보냄
   - 작업 공간의 셸은 Supabase에 접속할 수 없어(네트워크 허용 목록) `curl` 대신 아래로 보냄
   - 외부인: 내장 브라우저에서 Supabase 페이지를 열고 `fetch`(apikey = publishable 키만)
   - 로그인 사용자: Supabase MCP `execute_sql`에서 `request.jwt.claims`와 `set local role authenticated`로 바꾸고, 오류를 잡아 글로 돌려주는 임시 함수로 한 번에 시험한 뒤 rollback

| # | 요청 | 기대 | 실제 출력 원문(앞부분) | 판정 |
|---|---|---|---|---|
| R1 | 외부인 `GET qz_questions` | 거부 | HTTP 401 `{"code":"42501",…GRANT SELECT ON` | 막힘 |
| R2 | 외부인 `GET qz_contest_sources` | 거부 | HTTP 401 `{"code":"42501",…` | 막힘 |
| R3 | 외부인 `GET qz_responses` | 거부 | HTTP 401 `{"code":"42501",…` | 막힘 |
| R4 | 외부인 `PATCH qz_profiles role` | 거부 | HTTP 401 `{"code":"42501",…GRANT SELECT, U` | 막힘 |
| R5 | 외부인 `GET tf_students`(잠근 뒤) | 거부 | HTTP 401 `{"code":"42501",…` | 막힘 |
| R6 | 외부인 `rpc/qz_save_source` | 거부 | HTTP 401 `…permission denied for function qz_save_source` | 막힘 |
| 1 | 응시자2 문항·정답 읽기 | 0행 | `허용됨: 0` | 0행 |
| 2 | 응시자2 자기 점수 수정 | 거부 | `막힘: permission denied for table qz_attempts` | 막힘 |
| 3 | 응시자2 자기 역할 수정 | 거부 | `막힘: permission denied for table qz_profiles` | 막힘 |
| 4 | 응시자2가 응시자1의 `qz_get_attempt` | 거부 | `막힘: 자기 응시만 볼 수 있음` | 막힘 |
| 5 | 응시자2 남의 답안 읽기 | 0행 | `허용됨: 0` | 0행 |
| 6 | 응시자2 제출한 응시 다시 제출 | 거부 | `막힘: 이미 제출함` | 막힘 |
| 7 | 응시자2 출제자용 응시 목록 | 거부 | `막힘: 자기가 개최한 대회의 응시 목록만 볼 수 있음` | 막힘 |
| 8 | 출제자1 시작한 대회에 문항 추가 | 거부 | `막힘: 시작한 대회는 고칠 수 없음` | 막힘 |
| 9 | 출제자1 시작한 대회 초안 승인 | 거부 | `막힘: 시작한 대회는 고칠 수 없음` | 막힘 |
| 10 | 출제자1 응시 시작 | 거부 | `막힘: 응시자만 응시할 수 있음` | 막힘 |
| - | 브라우저 소스에 키 | 없음 | 03:04 Playwright MCP 검색 결과 「없음」(판 48f179b, 이후 키를 다루는 코드는 바뀌지 않음) | 없음 |

판정: 16건 모두 기대대로. 기대와 다른 것이 없어 4번(고치기 전 커밋, 캡처 요청)은 해당 없음.
