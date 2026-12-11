# Playwright MCP로 배포 앱 시험 (2026-12-12 02:36 KST, 판 0d28980)

- 도구: Claude 데스크톱 앱에 추가한 Playwright 플러그인(anthropics/claude-plugins-official)의 로컬 MCP. 이 대화(클로드 세션)에서 호출.
- 계정: 로그인하지 않은 외부인
- 호출한 도구와 결과(원문)

| 단계 | Playwright 도구 | 결과 |
|---|---|---|
| 1 | `browser_navigate` https://quiz-contest-final-flax.vercel.app/ | 제목 「공정한 퀴즈 대회」 |
| 2 | `browser_evaluate` 첫 화면 표지 점검 | login-email, login-password, login-submit, login-github, build-sha, submitter, contest-link 모두 「있음」, 공고에 없는 표지 없음, build_sha 「0d28980」, submitter 「1926 김세란」, 대회 링크 1개 |
| 3 | `browser_click` `[data-testid=contest-link]` | /contests/e3623e84-… 대회 화면 |
| 4 | `browser_click` `[data-testid=leaderboard-link]` | /contests/e3623e84-…/leaderboard |
| 5 | `browser_evaluate` 순위표 행 읽기 | 2행: 1 응시자3 5 29 / 2 응시자1 4 22, rank·score·elapsed 숫자만(true), 이메일 안 보임(false) |
| 6 | `browser_evaluate` 응답 헤더 | x-frame-options DENY, content-security-policy frame-ancestors 'none', x-content-type-options nosniff, referrer-policy strict-origin-when-cross-origin, x-powered-by 없음(null) |
| 7 | `browser_take_screenshot` | 순위표 전체 화면(사용자 컴퓨터의 `.playwright-mcp/leaderboard-0d28980.png`, 깃에 올리지 않음) |
| 8 | `browser_close` | 종료 |

판정: 외부인 흐름(첫 화면 → 대회 화면 → 순위표)과 표지, 보안 헤더 모두 기대대로.
확인하지 못한 것: 로그인이 필요한 흐름(비밀번호를 클로드가 입력하지 않음), 화면 이탈 횟수.
