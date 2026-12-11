# 보고서용 캡처 목록

받은 시각은 사용자가 대화에 캡처를 보낸 한국 시각이다(찍은 시각과 조금 다를 수 있음).
비밀 값(오픈라우터 키, 깃허브 Client secret, 채점용 비밀번호)이 보이는 캡처는 넣지 않는다.

| 번호 | 파일 | 장면 | 받은 시각 | 보고서에서 쓸 곳 |
|---|---|---|---|---|
| 01 | 01_supabase_schema_실행성공.png | SQL Editor에서 `db/schema.sql` 실행, Success | 12/11 23:23 | DB 설계(3.3절 6번) |
| 02 | 02_supabase_채점계정5개_생성.png | Authentication → Users에 채점용 계정 5개 | 12/11 23:31 | 채점용 계정 준비(4.2절 1번) |
| 03 | 03_supabase_채점계정_역할확인.png | `db/grader_accounts.sql` 결과 5줄(역할·표시 이름·confirmed) | 12/11 23:34 | 채점용 계정 준비 |
| 04 | 04_vercel_환경변수.png | Vercel 환경 변수 3개(오픈라우터 키는 가려짐) | 12/11 23:58 | 배포, 키 관리(2.7.1항) |
| 05 | 05_vercel_배포성공.png | Deployed to Production | 12/12 00:02 | 배포 |
| 06 | 06_배포앱_첫화면_6dfcd1f.png | 배포 앱 첫 화면, 아래에 판 6dfcd1f · 1926 김세란 | 12/12 00:04 | 앱 화면 구성(3.3절 8번) |
| 07 | 07_github_vercel앱_저장소권한.png | 깃허브에서 Vercel 앱에 quiz-contest-final만 허용 | 12/11 23:52 | 배포 |
| 08 | 08_github_oauth앱_등록화면.png | 깃허브 OAuth App 등록 화면(이때 콜백 주소를 설명 칸에 잘못 넣었다가 Redirect URI 칸으로 옮김) | 12/12 00:23 | 깃허브 로그인 설정 과정(3.3절 7번) |
| 09 | 09_supabase_github_provider_enabled.png | Supabase Auth Providers에서 GitHub ENABLED | 12/12 00:32 | 깃허브 로그인 설정 과정 |
| 10 | 10_supabase_url_configuration.png | Site URL과 Redirect URL(`/auth/callback`) | 12/12 00:34 | 깃허브 로그인 설정 과정 |
| 11 | 11_github로그인_뒤_역할정하기.png | 깃허브 로그인 뒤 처음 나오는 역할 정하기 화면(판 744331d) | 12/12 00:39 | 깃허브 로그인(3.3절 7번), 역할 결정 방법(2.1절) |
| 12 | 12_오류_역할정한뒤_머리글갱신안됨_744331d.png | **[틀린 곳 1 증거 나.]** 응시자로 정한 뒤 첫 화면 머리글이 여전히 「역할을 아직 정하지 않음」(판 744331d, 고치기 전) | 12/12 00:40 | 3.3절 5번 사례 |
| 13 | 13_확인_새로고침하면_응시자로보임_744331d.png | **[틀린 곳 1 원인 확인]** 같은 화면에서 F5를 누르니 「ttotoori-collab (응시자)」로 보임 → 역할은 저장됐고 머리글만 갱신되지 않음(판 744331d) | 12/12 00:41 | 3.3절 5번 사례 |
| 14 | 14_고친뒤_판b6ad536.png | 고친 판 b6ad536 배포 확인(응시자로 로그인한 상태) | 12/12 00:46 | 사례 1 다. |
| 15 | 15_고친뒤_로그아웃_머리글로그인_b6ad536.png | 로그아웃 뒤 머리글이 「로그인」 단추로 바뀜(판 b6ad536) | 12/12 00:46 | 사례 1 다. |
| 16 | 16_supabase_qz테이블7개_RLS_정책확인.png | SQL로 qz_ 테이블 7개 모두 RLS 켜짐, 정책 수 확인(qz_attempt_items만 0: 함수로만 접근) | 12/12 00:50 | DB 설계, 접근 제한(2.7.1항) |
| 16 | 16_supabase_qz테이블7개_RLS_정책수.png | SQL로 qz_ 테이블 7개의 RLS 켜짐과 정책 수 확인(qz_attempt_items만 정책 0) | 12/12 00:57 | 접근 제한 확인(3.3절 4번 보조, 6번) |
| 17 | 17_정답공개뒤_내답안_b6ad536.jpg | 정답 공개 시각(01:35) 뒤 응시자1의 내 답안: 내가 고른 것과 정답이 함께 보임(판 b6ad536, 클로드가 내장 브라우저에서 찍음) | 12/12 01:36 | 앱 화면 구성, 정답 공개 규칙(2.3절) |
| 18 | 18_supabase_커넥터_연결됨.png | Claude 커넥터 목록에 Supabase 「연결됨」 | 12/12 02:15 | Supabase MCP 연결 과정 |
| 19 | 19_supabase_MCP_권한허용화면.png, 19b_supabase_authorize_원본.png | Supabase가 Claude에게 권한 허용(조직 ttotoori) | 12/12 02:11~02:15 | Supabase MCP 연결 과정 |
| 20 | 20_supabase_MCP_사용시작.png | 대화에서 「Supabase 사용 중」 표시 | 12/12 02:15 | 3.3절 4번(필수 화면 2 앞부분) |
| 21 | 21_playwright_플러그인_추가됨.png | Code 탭 플러그인 관리에서 playwright(anthropics/claude-plugins-official) 「추가됨」 | 12/12 02:36 | Playwright MCP 준비(3.3절 4번 보조, 선택) |
| 22 | 22_playwright_플러그인_추가_대화.png | 플러그인 추가 안내와 추가됨 화면 | 12/12 02:37 | 선택(보고서가 길면 뺌) |
