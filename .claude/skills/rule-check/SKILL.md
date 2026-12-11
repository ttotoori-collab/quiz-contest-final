---
name: rule-check
description: 배포 앱이나 Supabase에 규칙을 어기는 요청을 실제로 보내 막히는지 확인하고, 명령과 출력 원문을 남긴다. 허점 점검과 보고서 증거를 만들 때 쓴다.
---

# 규칙 위반 요청 점검

1. 먼저 `git log -1 --oneline`을 실행해 지금 판을 출력에 남긴다(보고서의 「고치기 전 상태」 증거).
2. `docs/TEST-PLAN.md` 3절의 항목마다 실제 요청을 보낸다.
   - Supabase REST: `curl -s "$SUPABASE_URL/rest/v1/<테이블>?select=*" -H "apikey: $KEY" -H "Authorization: Bearer <토큰 또는 KEY>"`
   - 함수: `curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/<함수>" -H ... -d '{...}'`
   - 화면: Playwright MCP로 해당 화면을 열고 `result` 표지와 버튼 유무를 본다.
3. 항목마다 「요청 / 기대 / 실제 출력 원문 / 판정」을 표로 적는다. 출력은 줄이더라도 고치지 않는다.
4. 기대와 다르면 고치기 전에 커밋하고, 사용자에게 화면 캡처를 요청한다.
5. 실행하지 못한 항목은 「실행 못 함」과 까닭을 적는다.
