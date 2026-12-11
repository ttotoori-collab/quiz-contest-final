# 시험 계획

## 1. DB 규칙(자동, `npm run test:db`)
PGlite에 `db/schema.sql`을 올리고 역할을 바꿔 가며 51건 시험. 실제 Supabase와는 다를 수 있으므로 2·3으로 다시 확인한다.

## 2. 배포 앱 기본 기능(Playwright MCP)
| # | 시험 | 기대 |
|---|---|---|
| 1 | 출제자1 로그인 → 대회 개최(한국 시각 입력) | 대회 화면의 시각이 입력한 한국 시각과 같음 |
| 2 | 자료 저장 → 문항 5개 저장 → 승인 | 승인 문항 5개 |
| 3 | 응시자1 응시 → 제출 | result 「제출」 |
| 4 | 내 답안 | my-score, my-answer-row(공개 전 정답 글 없음) |
| 5 | 순위표(로그인/외부인) | rank, name, score, elapsed 숫자만 |
| 6 | 깃허브 로그인 단추 | github.com 인증 화면 |
| 7 | AI 초안 | 초안 생김 또는 result 「실패」 |
| 8 | 응시 중 새로 고침, 대회 화면 재진입 | 같은 응시, start-attempt 없음 |
| 9 | 5분 15초 뒤 제출 | result 「지각」, 순위표에 없음 |
| 10 | 다른 탭으로 갔다 옴 | 응시 화면과 출제자 응시 목록의 횟수 증가 |

## 3. 허점 점검(직접 요청 보내기)
publishable 키로 Supabase REST(`/rest/v1/...`, `/rest/v1/rpc/...`)에 직접 요청해 본다.
- 외부인/응시자가 `qz_questions`, `qz_contest_sources` 읽기 → 0행 또는 거부
- 응시자가 `qz_attempts.score`, `qz_profiles.role` 수정 → 거부
- 다른 응시자의 `qz_get_attempt`, `qz_responses` → 거부/0행
- 시작한 대회에 `qz_save_question`, `qz_approve_question` → 거부
- 제출한 응시 다시 `qz_submit_attempt` → 거부
- 출제자가 `qz_start_attempt` → 거부
- 응시자가 다른 대회 `qz_attempt_list` → 거부
- 브라우저 소스에 오픈라우터 키·secret 키가 없는지 확인
