import subprocess, json, re, sys
pdf = sys.argv[1]
n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout).group(1))
pages = [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', pdf, '-'], capture_output=True, text=True).stdout for i in range(1, n + 1)]
items = ["1. 서론","2. 개발 절차와 도구","2.1 개발 절차와 단계별 문서","2.2 서브에이전트와 스킬","2.3 MCP 활용","3. 앱 구조","3.1 접근 제한 방식","3.2 DB 설계","3.3 깃허브 로그인 설정","4. 앱 화면 구성","4.1 사용 순서","4.2 안내","4.3 되돌아가는 방법","5. 시험 결과","6. 클로드의 결과가 실제와 다른 곳","6.1 사례 1: 역할을 정한 뒤 머리글이 바뀌지 않음","6.2 사례 2: 같은 Supabase 프로젝트의 중간 과제 테이블이 외부에 열려 있음","6.3 사례 3: 승인한 뒤 자료를 바꾸면 근거가 자료에 없는 문항이 쓰임","7. 해결하지 못한 문제","7.1 화면 이탈 횟수가 실제보다 많이 기록되었을 수 있음","7.2 AI 초안이 실제로 만들어지는 경로를 확인하지 못함","7.3 그 밖의 문제","8. 결론","8.1 배운 점","8.2 느낀 점","8.3 다짐한 점","참고 문헌"]
norm = lambda s: re.sub(r'\s+', '', s)
out = {}
for it in items:
    key = norm(it)[:18]
    for i in range(2, n):  # 표제지(0), 목차(1) 제외
        lines = [norm(l) for l in pages[i].splitlines()]
        if any(l.startswith(key) for l in lines):
            out[it] = i - 1  # 본문 첫 쪽 = 1
            break
print(json.dumps(out, ensure_ascii=False))
missing = [i for i in items if i not in out]
print('missing', missing, file=sys.stderr)
json.dump(out, open('toc.json', 'w'), ensure_ascii=False)
