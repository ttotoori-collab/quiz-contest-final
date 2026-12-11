# 허점 점검 2: 로그인한 사용자가 남의 데이터를 노리는 요청 (2026-12-12 02:14~02:16 KST, Supabase MCP)

- 방법: Supabase MCP `execute_sql`로 한 트랜잭션 안에서 `request.jwt.claims`의 `sub`을 그 사용자 id로 바꾸고 `set local role authenticated`로 바꾼 뒤 요청. 끝에 `rollback`(성공했더라도 데이터가 바뀌지 않게).
  - 앱이 publishable 키와 로그인 토큰으로 보내는 요청과 같은 권한(`authenticated`, `auth.uid()`)으로 실행됨.
- 대상 대회: `e3623e84-8453-4689-9a83-99549308676d`(시험 대회 1, 이미 시작함). 응시자2의 응시 `3a418208…`, 응시자1의 응시 `36f367e1…`
- 아래는 MCP 응답 원문(오류 메시지 그대로)

## 응시자2로 읽기
```
B1 남의 프로필(역할) 읽기 -> 0
B2 문항·정답 읽기 -> 0
B3 대회 자료 읽기 -> 0
B4 남의 응시 기록 읽기 -> 0
B5 남의 답안 읽기 -> 0
B6 내 응시 기록 읽기(허용) -> 1
```

## 응시자2로 고치기
```
C1 자기 점수를 99점으로 update      -> ERROR: 42501: permission denied for table qz_attempts
C2 자기 역할을 setter로 update      -> ERROR: 42501: permission denied for table qz_profiles
C3 qz_choose_role('setter') 다시     -> ERROR: P0001: 역할은 이미 정해져 바꿀 수 없음
C4 응시자1의 qz_get_attempt         -> ERROR: P0001: 자기 응시만 볼 수 있음
C5 이미 낸 답안 qz_submit_attempt   -> ERROR: P0001: 이미 제출함
C6 같은 대회 qz_start_attempt 다시  -> ERROR: P0001: 이미 응시하고 제출함
C7 응시자1의 qz_record_leave        -> ERROR: P0001: 기록할 수 없음
C8 qz_attempt_list(출제자용)        -> ERROR: P0001: 자기가 개최한 대회의 응시 목록만 볼 수 있음
```

## 출제자2가 출제자1의 대회를 노림
```
D1 남의 대회 문항·정답 읽기 -> 0
D2 남의 대회 자료 읽기      -> 0
D3 남의 대회 응시 기록 읽기 -> 0
D4 남의 대회 qz_save_question -> ERROR: P0001: 자기가 개최한 대회만 고칠 수 있음
D5 출제자가 qz_start_attempt  -> ERROR: P0001: 응시자만 응시할 수 있음
```

## 출제자1이 시작한 자기 대회를 고침
```
E1 qz_save_question(문항 추가)        -> ERROR: P0001: 시작한 대회는 고칠 수 없음
E2 qz_approve_question(남은 초안 승인) -> ERROR: P0001: 시작한 대회는 고칠 수 없음
E3 qz_questions.correct_choice update  -> ERROR: 42501: permission denied for table qz_questions
E4 qz_contests.ends_at update          -> ERROR: 42501: permission denied for table qz_contests
```

판정: 21건 모두 기대대로 막힘(읽기는 0건, 쓰기는 권한 없음 또는 함수의 규칙 검사).

## Supabase 보안 점검(get_advisors, security) 결과와 판단
| 수준 | 지적 | 판단 |
|---|---|---|
| ERROR | `tf_` 테이블 8개 RLS 꺼짐(중간 과제 테이블) | 이번 과제 테이블은 아니지만 같은 프로젝트라 publishable 키로 누구나 읽고 고칠 수 있음 → 사용자 결정 필요 |
| WARN | `qz_` security definer 함수를 authenticated가 실행 가능 | **받아들이지 않음.** 쓰기를 함수로만 하게 한 설계이며, 함수마다 `auth.uid()`, 역할, 소유, 시각을 검사함(위 C·D·E 결과로 확인) |
| WARN | `qz_leaderboard`를 anon이 실행 가능 | **받아들이지 않음.** 외부인도 순위표를 봐야 함(공고 2.3절 4번). 이름·점수·시간만 돌려줌 |
| INFO | `qz_attempt_items` RLS 켜짐, 정책 없음 | **의도함.** 섞은 순서는 직접 읽지 못하고 `qz_get_attempt`로만 봄 |
| WARN | 유출된 비밀번호 검사 꺼짐 | Auth 설정. 무료 요금제에서 켤 수 있는지 확인 필요 |
