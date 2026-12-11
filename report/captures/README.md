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
