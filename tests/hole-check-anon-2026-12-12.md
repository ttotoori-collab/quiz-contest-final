# 허점 점검 1: 외부인(로그인 안 함)이 publishable 키로 DB에 직접 보낸 요청 (2026-12-12 02:06경 KST)

- 방법: 내장 브라우저에서 `https://szedadonmqobxpticrlc.supabase.co`를 연 뒤 그 페이지에서 `fetch`로 REST(`/rest/v1/...`, `/rest/v1/rpc/...`)와 GraphQL(`/graphql/v1`)에 요청. 헤더는 `apikey: <publishable 키>`만(로그인 토큰 없음).
- 대상 대회: `e3623e84-8453-4689-9a83-99549308676d`(시험 대회 1)
- 기대: 대회 목록과 순위표만 허용, 나머지는 모두 거부
- 아래는 출력 원문(응답 본문 앞 160자, 줄임 표시 없이 자름)

```
A1 외부인 대회 목록 읽기 | HTTP 200 | [{"id":"e3623e84-8453-4689-9a83-99549308676d","title":"시험 대회 1"}]
A2 외부인 문항·정답 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_questions TO anon;","message":"permissi
A3 외부인 대회 자료 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_contest_sources TO anon;","message":"pe
A4 외부인 프로필(역할) 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_profiles TO anon;","message":"permissio
A5 외부인 응시 기록 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_attempts TO anon;","message":"permissio
A6 외부인 답안 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_responses TO anon;","message":"permissi
A7 외부인 섞은 순서 읽기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_attempt_items TO anon;","message":"perm
A8 외부인 순위표 함수 | HTTP 200 | [{"rank":1,"display_name":"응시자3","score":5,"elapsed":29}, 
 {"rank":2,"display_name":"응시자1","score":4,"elapsed":22}]
A9 외부인 응시 시작 함수 | HTTP 401 | {"code":"42501","details":null,"hint":null,"message":"permission denied for function qz_start_attempt"}
A10 외부인 내 답안(정답) 함수 | HTTP 401 | {"code":"42501","details":null,"hint":null,"message":"permission denied for function qz_my_answers"}
A11 외부인 응시 목록 함수 | HTTP 401 | {"code":"42501","details":null,"hint":null,"message":"permission denied for function qz_attempt_list"}
A12 외부인 점수 고치기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT, UPDATE ON public.qz_attempts TO anon;","message":"p
A13 외부인 대회 만들기 | HTTP 401 | {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.qz_contests TO anon;","message":"permissio
A14 외부인 문항 승인 함수 | HTTP 401 | {"code":"42501","details":null,"hint":null,"message":"permission denied for function qz_approve_question"}
A15 외부인 내부 도우미 함수 | HTTP 401 | {"code":"42501","details":null,"hint":null,"message":"permission denied for function qz_my_role"}
A16 외부인 GraphQL로 문항·정답 읽기 | HTTP 200 | {"errors": [{"message": "pg_graphql extension is not enabled."}]}
```

판정: 16건 모두 기대대로(A1, A8만 허용, A16은 GraphQL 꺼짐).
로그인한 사용자(응시자·다른 출제자)가 남의 데이터를 노리는 요청은 「허점 점검 2」에서 Supabase MCP로 시험한다.
