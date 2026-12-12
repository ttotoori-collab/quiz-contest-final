// 기말 과제 보고서(.docx) 생성. 사용: node build.js <toc.json 또는 없음> <출력.docx>
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, BorderStyle,
  AlignmentType, HeadingLevel, Header, Footer, PageNumber, NumberFormat, ShadingType, PageBreak,
  TabStopType, TabStopPosition, LevelFormat, VerticalAlign,
} = require("docx");

const CAP = "/home/claude/quiz-contest-final/report/captures/";
const TOC = process.argv[2] && fs.existsSync(process.argv[2]) ? JSON.parse(fs.readFileSync(process.argv[2])) : {};
const OUT = process.argv[3] || "report.docx";
const FONT = "맑은 고딕";
const TEXT_W = 9638; // A4 너비 11906 - 여백 1134*2 (DXA)

let figNo = 0, tabNo = 0;

// ---------- 글 도우미 ----------
function runs(text, opts = {}) {
  // **굵게**, [[채울 곳]] 표시 지원
  const out = [];
  const re = /(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, size: opts.size || 22, ...opts.run }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), bold: true, font: FONT, size: opts.size || 22, ...opts.run }));
    else out.push(new TextRun({ text: "[" + t.slice(2, -2) + "]", highlight: "yellow", font: FONT, size: opts.size || 22, ...opts.run }));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, size: opts.size || 22, ...opts.run }));
  return out;
}
const P = (text, o = {}) => new Paragraph({ children: runs(text, o), spacing: { after: 120, line: 360 }, indent: o.noIndent ? undefined : { firstLine: 220 }, alignment: o.align || AlignmentType.JUSTIFIED, ...o.para });
const B = (text, level = 0) => new Paragraph({ children: runs(text), numbering: { reference: "bul", level }, spacing: { after: 60, line: 320 } });
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, font: FONT, size: 32, bold: true })], spacing: { before: 0, after: 240 }, keepNext: true });
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, font: FONT, size: 26, bold: true })], spacing: { before: 240, after: 120 }, keepNext: true });
const H3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text, font: FONT, size: 23, bold: true })], spacing: { before: 180, after: 80 }, keepNext: true });
const CODE = (text) => new Paragraph({ children: [new TextRun({ text, font: "Consolas", size: 18 })], spacing: { after: 0, line: 260 }, shading: { type: ShadingType.CLEAR, fill: "F2F2F2", color: "auto" }, indent: { left: 200 } });

function figure(file, caption, maxW = 600) {
  figNo++;
  const f = CAP + file;
  const out = [];
  if (fs.existsSync(f)) {
    const { w, h } = imgSize(f);
    let width = Math.min(maxW, 600);
    let height = Math.round((h / w) * width);
    if (height > 820) { width = Math.round(width * 820 / height); height = 820; }
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({ type: f.endsWith(".jpg") ? "jpg" : "png", data: fs.readFileSync(f), transformation: { width, height } })] }));
  } else {
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      border: { top: bd(), bottom: bd(), left: bd(), right: bd() }, children: runs("[[" + file + "]]") }));
  }
  out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: runs(`그림 ${figNo}. ${caption}`, { size: 20 }) }));
  return out;
}
const bd = (style = BorderStyle.SINGLE, size = 4) => ({ style, size, color: "808080" });
function imgSize(f) {
  const b = fs.readFileSync(f);
  if (f.endsWith(".png")) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  let i = 2; // jpg
  while (i < b.length) {
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return { w: 800, h: 600 };
}

// 표: 제목은 위, 위·아래는 쌍선(지침 3.8)
function table(caption, header, rows, widths) {
  tabNo++;
  const total = widths.reduce((a, b) => a + b, 0);
  const scale = TEXT_W / total;
  const w = widths.map((x) => Math.round(x * scale));
  w[w.length - 1] += TEXT_W - w.reduce((a, b) => a + b, 0);
  const cell = (t, i, isHead, rowIdx, last) => new TableCell({
    width: { size: w[i], type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: isHead ? { type: ShadingType.CLEAR, fill: "E7E6E6", color: "auto" } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    borders: {
      top: rowIdx === 0 ? { style: BorderStyle.DOUBLE, size: 6, color: "000000" } : bd(),
      bottom: last ? { style: BorderStyle.DOUBLE, size: 6, color: "000000" } : bd(),
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    children: [new Paragraph({ children: runs(t, { size: 18, run: isHead ? { bold: true } : {} }), spacing: { after: 0, line: 270 } })],
  });
  const all = [header, ...rows];
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 160, after: 80 }, children: runs(`표 ${tabNo}. ${caption}`, { size: 20 }) }),
    new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: w,
      rows: all.map((r, ri) => new TableRow({ tableHeader: ri === 0, cantSplit: true, children: r.map((t, i) => cell(t, i, ri === 0, ri, ri === all.length - 1)) })) }),
    new Paragraph({ spacing: { after: 160 }, children: [] }),
  ];
}

// ---------- 내용 ----------
const ch = {};

ch.c1 = [
  H1("1. 서론"),
  P("이 보고서는 기말 과제 「공정한 온라인 퀴즈 대회 웹 앱 만들기」의 개발 과정과 검증 결과를 정리한다. 이 과제가 확인하려는 것은 두 가지이다. 첫째는 대회의 공정성을 해치는 일, 곧 대회 중 검색과 앱의 허점을 이용한 조작을 앱이 막는가이다. 둘째는 클로드가 만든 결과를 그대로 믿지 않고 학생이 직접 실행해 확인하는가이다(공고 1.2절, 3.3절)."),
  P("앱은 Next.js로 만들어 Vercel에 배포하였고, 로그인과 데이터는 Supabase를 썼다. 검색 기회를 줄이기 위해 응시 제한 시간 5분과 문항·선택지 섞기를 두었고, 응시 화면을 벗어난 횟수를 출제자에게 보였다. 규칙은 화면이 아니라 DB의 접근 제한(RLS)과 DB 함수가 막도록 만들었다."),
  P("이 보고서에서 「이 세션」은 Claude 채팅 대화 「Supabase 준비 단계 확인」(12/11 22:21 시작)을 말한다. 이 대화의 기록은 제출물 6번의 conversations.json(설정 → 개인정보 보호 → 데이터 내보내기로 받은 파일)에 있다. 저장소를 PC로 받아 온 Code 세션 「Git clone quiz-contest-final」은 같은 zip 안의 session-export-1797016777916.zip에 있다. 검증은 이 세션에서 직접 실행한 시험만 근거로 삼았다. 시험은 DB 규칙 시험 54건, 배포 앱 화면 시험 22건, 외부인과 로그인 사용자의 허점 점검 37건, Playwright MCP 시험, 리뷰어 에이전트와 스킬 점검이다. 이 과정에서 클로드의 결과가 실제와 다른 곳 3건을 찾아 고쳤다."),
  P("2장에서는 개발 절차와 도구를, 3장에서는 앱 구조와 DB 설계를, 4장에서는 앱 화면 구성을 설명한다. 5장은 시험 결과, 6장은 클로드의 결과가 실제와 다른 곳, 7장은 해결하지 못한 문제를 다룬다. 8장에서 결론을 맺는다."),
];

ch.c2 = [
  H1("2. 개발 절차와 도구"),
  P("이 장에서는 단계별 문서, 서브에이전트와 스킬, MCP를 어떻게 썼는지 설명한다."),
  H2("2.1 개발 절차와 단계별 문서"),
  P("과제를 시작할 때 코드를 만들기 전에 공고 PDF를 저장소 docs/에 넣어 커밋하였다(커밋 db82d31). 이어서 클로드가 지킬 규칙을 CLAUDE.md에 적었다. 표 1은 저장소에 둔 단계별 문서와 처음 커밋한 판이다."),
  ...table("단계별 문서와 처음 커밋한 판", ["문서", "경로", "처음 커밋"], [
    ["공고(보완판)", "docs/기말과제공고_261204.pdf", "db82d31"],
    ["클로드 작업 규칙", "CLAUDE.md", "fa7452c"],
    ["PRD, 설계, 구현 계획, 시험 계획", "docs/PRD.md, DESIGN.md, PLAN.md, TEST-PLAN.md", "6dfcd1f"],
    ["커스텀 명령어", ".claude/commands/check-rules.md", "6dfcd1f"],
    ["서브에이전트", ".claude/agents/security-reviewer.md", "6dfcd1f"],
    ["스킬", ".claude/skills/rule-check/SKILL.md", "6dfcd1f"],
    ["DB 정의", "db/schema.sql", "e4be035(처음), d375a47(실제 DB에서 내보냄)"],
    ["README", "README.md", "e4be035"],
  ], [3, 5, 3]),
  P("PRD, 설계, 구현 계획, 시험 계획은 단계를 마칠 때마다 따로 커밋하지 못하고, 1단계 구현 직후 한 번에 커밋하였다(6dfcd1f). 이 점은 7장에 적었다."),
  H2("2.2 서브에이전트와 스킬"),
  P("서브에이전트와 스킬은 맡기는 일의 성격으로 구별하였다. 서브에이전트(security-reviewer)에는 판단이 필요한 일, 곧 저장소 전체를 읽고 허점이 될 만한 곳을 찾는 검토를 맡겼다. 스킬(rule-check)에는 절차가 정해진 일, 곧 정해진 요청을 보내고 출력 원문을 표로 남기는 반복 점검을 맡겼다. 커스텀 명령어(check-rules)는 공고 2장의 규칙마다 막는 곳을 파일과 줄로 정리하게 하였다."),
  P("리뷰어 에이전트는 높음·중간 수준의 허점은 없고 낮음 6건, 정보 5건을 지적하였다. 지적은 그대로 믿지 않고, 받아들일 지적은 실제 DB에서 재현한 뒤 고쳤다. 표 2는 주요 지적과 반영 여부이다(전체는 docs/REVIEW-2026-12-12.md)."),
  ...table("리뷰어 에이전트의 주요 지적과 반영", ["지적", "직접 확인", "반영", "근거"], [
    ["승인한 뒤 자료를 바꾸면 근거가 자료에 없는 문항이 쓰임", "실제 DB에서 재현", "받아들임", "공고 2.5절 3번 우회. 6장 사례 3"],
    ["새로 고침도 화면 이탈로 셀 수 있음", "재현 안 함", "받아들임", "공고 2.2절 4번: 새로 고침은 같은 응시"],
    ["표시 이름에 이메일을 넣으면 순위표에 보임", "PGlite 시험 추가", "받아들임", "공고 2.3절 4번"],
    ["근거 문장이 한 글자여도 승인됨", "재현 안 함", "받아들이지 않음", "자료에 있는지는 검사함. 최소 길이를 두면 정상 근거가 막힐 위험"],
    ["주소창·캡처 도구도 이탈로 셈", "재현 안 함", "받아들이지 않음", "공고는 다른 창으로 옮긴 것도 세라고 함. 브라우저가 구별 못 함"],
    ["AI 초안을 무제한 호출해 키 비용 소모", "재현 안 함", "받아들이지 않음", "공고상 누르는 횟수 제한 없음. 크레딧이 없어 비용 없음"],
  ], [5, 2, 2, 5]),
  P("스킬 rule-check는 리뷰 지적을 고친 뒤의 판(e0b59e1)에서 실행하였다. 외부인 요청 6건과 로그인 사용자 요청 10건이 모두 기대대로 막혔다(tests/rule-check-skill-2026-12-12.md). 커스텀 명령어 check-rules는 공고 2장 규칙 29개를 정리하였고, 화면에서만 막는 규칙은 찾지 못하였다(docs/RULE-CHECK.md)."),
  H2("2.3 MCP 활용"),
  P("Playwright MCP는 데스크톱 앱에 Playwright 플러그인을 추가해 썼다. 이 세션에서 배포 앱을 외부인으로 열어 표지, 순위표, 보안 헤더를 시험하였다(그림 1). Supabase MCP는 Claude 커넥터로 연결하였다. 실제 DB의 테이블과 RLS 정책, 테이블 권한을 확인하였고(그림 2), 클로드에게 시켜 접근 설정을 바꾸었다(그림 3)."),
  ...figure("그림1_Playwright_MCP.png", "Playwright MCP로 배포 앱을 시험한 대화 화면(위: 이 세션의 MCP 호출 목록, 아래: 순위표 확인 결과. 이메일 노출 없음)"),
  ...figure("그림2_Supabase_MCP_확인.png", "Supabase MCP로 테이블과 접근 설정을 확인한 대화 화면(위: 테이블별 권한 SQL, 아래: 테이블 15개 모두 RLS 켜짐)"),
  ...figure("필수화면3_Supabase_MCP_설정변경.png", "Supabase MCP로 접근 설정을 바꾼 기록(마이그레이션 목록. lock_midterm_tf_tables가 중간 과제 tf_ 테이블 잠금)"),
  P("그림 1~3은 모두 채팅 대화 「Supabase 준비 단계 확인」(대화 id eba7e706-9f79-45d5-aaf2-29d5c76d4e6c, 기록은 제출물 6번의 conversations.json)에서 나왔다. 대화 시작은 12/11 22:21이다. 그림 1·2는 12/12 03:34에 다시 실행한 결과이고, 그림 3의 설정 변경은 12/12 02:41~02:44에 하였다."),
];

ch.c3 = [
  H1("3. 앱 구조"),
  P("이 장에서는 접근 제한 방식, DB 설계, 깃허브 로그인 설정을 설명한다."),
  H2("3.1 접근 제한 방식"),
  P("접근 제한은 강의 8장 방식(Supabase 로그인과 RLS)을 기본으로 하였다. 모든 qz_ 테이블에 RLS를 켜고, 외부인(anon)과 로그인 사용자(authenticated)의 쓰기 권한을 모두 회수하였다. 읽기는 정책으로 꼭 필요한 행만 허용하였다. 대회 목록은 누구나 읽고, 문항·정답·자료는 그 대회의 출제자만 읽는다. 응시 기록은 본인과 그 대회의 출제자만, 답안은 본인만 읽는다."),
  P("쓰기는 모두 security definer 함수로만 한다. 함수는 로그인한 사용자(auth.uid()), 역할, 대회 소유, DB 서버 시각(now())을 검사한다. 그래서 화면의 단추를 숨기는 것과 별개로, 요청을 직접 보내도 규칙을 어길 수 없다. 브라우저로는 publishable 키만 내려가며, secret 키는 쓰지 않았다. 오픈라우터 키는 Vercel 서버 환경 변수에만 두었다."),
  H2("3.2 DB 설계"),
  P("그림 4는 DB의 테이블과 관계이다. 공고 2.7.3항의 테이블과 열은 이름 그대로 두고, 표 3의 두 테이블과 몇 개의 열을 더하였다."),
  ...figure("00_ER_다이어그램.png", "DB 테이블과 관계(ER 다이어그램). 주황색은 더한 테이블"),
  ...table("공고 2.7.3항에서 더한 테이블과 열", ["테이블", "더한 것", "까닭"], [
    ["qz_contest_sources(새 테이블)", "contest_id, source_text, updated_at", "대회 자료를 응시자가 대회 중에 참고하지 못하게 분리하고 출제자만 읽게 함"],
    ["qz_attempt_items(새 테이블)", "attempt_id, question_id, position, choice_order", "응시마다 섞은 문항 순서와 선택지 순서. 직접 읽기 불가"],
    ["qz_questions", "criterion, evidence, evidence_source, origin", "판단 기준, 근거 문장, 근거의 출처, 손/AI 구분"],
    ["qz_attempts", "is_late, leave_count", "지각 제출 표시, 화면 이탈 횟수"],
  ], [3, 4, 5]),
  P("qz_attempts에는 (contest_id, player_id) 유일 제약을 두어 한 대회에 한 번만 응시하게 하였다. 대회 길이(6분~24시간), 선택지 4개, 정답 번호 1~4는 검사 제약으로 막았다. db/schema.sql은 Supabase MCP로 실제 DB에서 내보냈다(커밋 d375a47). 그림 5는 qz_ 테이블 7개의 RLS가 켜진 것을 SQL로 확인한 화면이다."),
  ...figure("16_supabase_qz테이블7개_RLS_정책수.png", "qz_ 테이블 7개의 RLS와 정책 수"),
  H2("3.3 깃허브 로그인 설정"),
  P("깃허브 로그인은 네 단계로 설정하였다. 먼저 깃허브에 OAuth App을 만들고, 콜백 주소에 Supabase의 /auth/v1/callback을 넣었다(그림 6). 처음에는 콜백 주소를 설명 칸에 잘못 넣었다가 Redirect URI 칸으로 옮겼다. 다음으로 Supabase의 GitHub 공급자를 켜고 Client ID와 Secret을 넣었다(그림 7). 끝으로 Site URL과 Redirect URL에 배포 주소를 넣었다(그림 8)."),
  ...figure("08_github_oauth앱_등록화면.png", "깃허브 OAuth App 등록 화면", 420),
  ...figure("09_supabase_github_provider_enabled.png", "Supabase 인증 공급자에서 GitHub 켬", 480),
  ...figure("10_supabase_url_configuration.png", "Supabase의 Site URL과 Redirect URL"),
  P("설정 뒤 깃허브 계정으로 로그인하자 처음 로그인한 사용자에게 역할을 정하는 화면이 나왔다(그림 9). 응시자로 정한 뒤 그 계정으로 대회에 응시하였다(그림 10)."),
  ...figure("11_github로그인_뒤_역할정하기.png", "깃허브 로그인 뒤 역할 정하기 화면"),
  ...figure("23_이탈시험_대회목록_진행중_1c1dee4.png", "깃허브 계정(ttotoori-collab, 응시자)으로 로그인한 첫 화면"),
];

ch.c4 = [
  H1("4. 앱 화면 구성"),
  P("이 장에서는 역할마다 화면을 쓰는 순서, 화면의 안내, 되돌아가는 방법을 설명한다."),
  H2("4.1 사용 순서"),
  P("모든 사용자는 첫 화면에서 대회 목록을 본다(그림 11). 목록에는 시작 전, 진행 중, 끝난 대회가 개수 제한 없이 모두 보인다. 화면 아래에는 판 번호와 제출자가 보인다."),
  ...figure("06_배포앱_첫화면_6dfcd1f.png", "로그인하지 않은 첫 화면(판 6dfcd1f)"),
  B("**출제자**: 첫 화면의 「새 대회 개최」 → 대회 이름과 시작·종료 시각(한국 시각) 입력 → 대회 화면에서 자료 저장, 문항 직접 넣기 또는 AI 초안 → 초안 카드의 「승인」 → 대회가 시작되면 같은 화면의 응시 목록에서 점수와 화면 이탈 횟수 확인"),
  B("**응시자**: 대회 링크 → 「응시 시작」 → 한 화면에 나온 문항 전체에 답 고르기 → 「답안 제출」 → 「내 답안과 점수 보기」"),
  B("**외부인**: 대회 링크 → 「순위표 보기」"),
  P("그림 12~14는 응시자의 응시, 제출, 내 답안 화면이다."),
  ...figure("25_이탈시험_응시화면_0번_1c1dee4.png", "응시 화면: 남은 시간과 화면 이탈 안내"),
  ...figure("26_이탈시험_제출_1c1dee4.png", "제출 결과"),
  ...figure("17_정답공개뒤_내답안_b6ad536.jpg", "정답 공개 시각 뒤의 내 답안", 480),
  H2("4.2 안내"),
  P("규칙에 막힌 동작은 화면 위 결과 안내에 「막힘: 까닭」으로 보인다. 예를 들어 시작 전에 응시하면 「막힘: 대회가 아직 시작하지 않음」이 나온다. 응시 화면은 남은 시간과 「응시 화면을 n번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」를 보여 준다. 제한 시간이 지나면 지금 내면 지각으로 0점이 된다고 알린다. AI 초안이 실패하면 「실패」와 함께 손으로 넣는 칸을 안내한다. 내 답안 화면은 정답이 공개되는 시각을 알려 준다."),
  H2("4.3 되돌아가는 방법"),
  P("모든 화면 위 왼쪽의 「공정한 퀴즈 대회」를 누르면 첫 화면으로 간다. 대회 화면에는 「← 대회 목록으로」, 응시·내 답안·순위표 화면에는 「← 대회 화면으로」가 있다. 응시 중에 대회 화면으로 돌아가면 「응시 이어 풀기」가 보여 같은 응시로 돌아간다."),
];

ch.c5 = [
  H1("5. 시험 결과"),
  P("이 장에서는 직접 실행한 시험의 결과를 정리한다. 표 4는 시험의 종류와 결과이다. 결과의 원문은 저장소 tests/와 docs/의 기록 파일에 있다."),
  ...table("시험의 종류와 결과", ["시험", "방법", "건수", "결과", "기록"], [
    ["DB 규칙 시험", "PGlite에 schema.sql을 올리고 역할을 바꿔 가며 시험", "54", "모두 통과", "tests/db-rules.mjs"],
    ["배포 앱 화면 시험", "내장 브라우저로 출제자·응시자·외부인 흐름 실행", "22", "21 통과, 1 부분 확인", "tests/ui-check-2026-12-12.md"],
    ["허점 점검 1(외부인)", "publishable 키로 REST·RPC·GraphQL에 직접 요청", "16", "모두 기대대로", "tests/hole-check-anon-2026-12-12.md"],
    ["허점 점검 2(로그인 사용자)", "Supabase MCP로 응시자·출제자 권한을 흉내 내 요청", "21", "모두 막힘", "tests/hole-check-auth-2026-12-12.md"],
    ["Playwright MCP", "외부인 흐름, 표지, 순위표, 보안 헤더, 키 노출", "8단계", "모두 기대대로", "tests/playwright-mcp-2026-12-12.md"],
    ["스킬 rule-check", "고친 뒤 판에서 위반 요청 재점검", "16", "모두 막힘", "tests/rule-check-skill-2026-12-12.md"],
  ], [3, 5, 1.2, 2.2, 4]),
  P("화면 시험에서는 시작 전 응시, 5분짜리 대회, 판단 기준 없는 최상급 문항, 선택지 중복이 모두 「막힘」으로 나왔다. 응시자마다 문항과 선택지 순서가 달랐고, 새로 고침과 재진입은 같은 응시로 이어졌다. 5분이 지난 뒤 제출한 답안은 맞는 답이 있어도 「지각」과 0점으로 기록되었고 순위표에서 빠졌다. 정답은 공개 시각 전에는 보이지 않았고 공개 시각 뒤에 보였다."),
  P("허점 점검에서 외부인은 대회 목록과 순위표만 읽을 수 있었다. 응시자는 남의 프로필, 문항, 정답, 자료, 응시, 답안을 하나도 읽지 못하였고, 점수와 역할을 고치지 못하였다. 출제자는 남의 대회를 고치지 못하였고, 시작한 자기 대회도 고치지 못하였다. 배포 앱의 브라우저 코드에서는 오픈라우터 키와 secret 키가 나오지 않았다."),
];

ch.c6 = [
  H1("6. 클로드의 결과가 실제와 다른 곳"),
  P("이 장에서는 클로드의 결과가 실제와 다른 곳 3건을 공고 3.3절 5번의 형식으로 정리한다. 각 사례는 고치기 전에 커밋하고, 고치기 전 상태의 결과를 남긴 뒤 고쳤다."),
  H2("6.1 사례 1: 역할을 정한 뒤 머리글이 바뀌지 않음"),
  P("틀린 곳은 app/actions.ts의 chooseRole이다. 역할을 정한 뒤 첫 화면으로만 보내, 화면 위 머리글(app/layout.tsx)이 새로 그려지지 않았다. 2장 규칙을 어긴 것은 아니고, 클로드가 만든 코드가 실제 동작과 달랐던 경우이다."),
  B("**가. 클로드가 틀렸다는 증거**: 클로드가 만든 판이 든 커밋 e4be035. 같은 코드가 판 744331d로 배포되어 있었음"),
  B("**나. 직접 확인한 증거**: 깃허브로 로그인해 응시자로 정한 직후 머리글이 「역할을 아직 정하지 않음」으로 남음(그림 15, 판 744331d). 같은 화면에서 F5를 누르니 「ttotoori-collab (응시자)」로 보여, 역할은 저장되었고 머리글만 갱신되지 않았음을 확인함(그림 16)"),
  B("**다. 고친 증거**: 커밋 b6ad536. 로그인·로그아웃·역할 정하기 뒤에 레이아웃을 무효화(revalidatePath)함. 고친 판에서 로그아웃하자 머리글이 바로 「로그인」으로 바뀜(그림 17)"),
  ...figure("12_오류_역할정한뒤_머리글갱신안됨_744331d.png", "고치기 전: 역할을 정한 뒤에도 「역할을 아직 정하지 않음」(판 744331d)"),
  ...figure("13_확인_새로고침하면_응시자로보임_744331d.png", "고치기 전: F5를 누르면 바르게 보임(판 744331d)"),
  ...figure("15_고친뒤_로그아웃_머리글로그인_b6ad536.png", "고친 뒤: 로그아웃하면 머리글이 바로 바뀜(판 b6ad536)"),
  H2("6.2 사례 2: 같은 Supabase 프로젝트의 중간 과제 테이블이 외부에 열려 있음"),
  P("Supabase MCP의 보안 점검이 같은 프로젝트에 있는 중간 과제(팀 편성 앱)의 tf_ 테이블 8개에 RLS가 꺼져 있다고 알렸다. 기말 과제와 같은 프로젝트라, 제출하는 publishable 키만으로 누구나 이 테이블을 읽고 고치고 지울 수 있었다. 웹 앱이 일반적으로 지켜야 할 보안 수칙에 어긋나는 허점을 스스로 찾아 막은 경우이다."),
  B("**가. 틀린 곳의 증거**: 클로드가 만든 것이 아니라 예전 과제에서 남은 설정. 이 세션 12/12 02:14경 Supabase MCP list_tables와 get_advisors(security) 결과. ERROR 「RLS Disabled in Public」 8건(출력 기록: report/cases.md 사례 2). 고친 뒤에는 이 경고가 사라져 같은 화면을 다시 만들 수 없음"),
  B("**나. 직접 확인한 증거**: 이 세션 12/12 02:41경 Supabase MCP execute_sql 결과. tf_ 8개 모두 RLS 꺼짐, 외부인 읽기·고치기·지우기 권한 있음(출력 기록: report/cases.md 사례 2). 고친 뒤 같은 SQL의 결과는 그림 2(tf_ 8개 모두 RLS 켜짐, 권한 없음)"),
  B("**다. 고친 증거**: 사용자 승인 뒤 Supabase MCP apply_migration 「lock_midterm_tf_tables」로 RLS를 켜고 권한을 회수함. 바꾼 뒤 tf_ 8개 모두 외부인 권한 없음, qz_contests는 그대로(그림 3). 스킬 점검에서 외부인의 tf_students 읽기가 HTTP 401로 막힘"),
  H2("6.3 사례 3: 승인한 뒤 자료를 바꾸면 근거가 자료에 없는 문항이 쓰임"),
  P("틀린 곳은 db/schema.sql의 qz_save_source이다. 클로드가 만든 판은 시작 전이고 자기 대회인지만 검사하였다. 그래서 문항을 승인한 뒤 근거 문장이 빠진 자료로 바꿀 수 있었다. 이는 공고 2.5절 3번 「이 근거 문장이 자료에 없으면 승인할 수 없음」을 우회한다. 리뷰어 에이전트가 지적하였으나, 지적만으로는 증거가 아니므로 실제 DB에서 재현하였다."),
  B("**가. 클로드가 틀렸다는 증거**: 커밋 e4be035(처음 만든 qz_save_source), 고치기 직전 판 696ca17. 규칙을 알린 곳: 커밋 db82d31의 공고 2.5절 3번"),
  B("**나. 직접 확인한 증거**: 이 세션 12/12 03:20경 Supabase MCP execute_sql(실제 DB, 출제자1 권한, rollback). 새 대회 → 문항 저장 → 승인 → 다른 자료로 교체 → 결과 「승인됨 true, 근거가_자료에_있음 false」(출력 기록: report/cases.md 사례 3, 리뷰 기록: docs/REVIEW-2026-12-12.md 2번)"),
  B("**다. 고친 증거**: Supabase MCP apply_migration 「qz_fix_source_change_and_display_name」과 저장소 커밋 6a0ac67. 고친 뒤 같은 재현은 「승인한 문항의 근거 문장이 새 자료에 없음」으로 막혔고, 근거를 남긴 채 자료를 늘리는 것은 허용되었다. DB 규칙 시험에 이 경우를 더해 54건 모두 통과함"),
];

ch.c7 = [
  H1("7. 해결하지 못한 문제"),
  P("이 장에서는 마감까지 해결하지 못한 문제와 그 원인을 적는다."),
  H2("7.1 화면 이탈 횟수가 실제보다 많이 기록되었을 수 있음"),
  P("크롬에서 깃허브 계정으로 응시하며 새 탭을 1번 열었다 돌아왔으나, 출제자 응시 목록의 화면 이탈 횟수는 2였다. 원인은 확인하지 못하였다. 응시 화면을 캡처하려고 캡처 도구나 다른 창으로 옮긴 것을 1번 더 세었을 수 있다. 이것은 「다른 창으로 옮겨 감」이라 공고 규칙대로의 동작이다. 새로 고침을 이탈로 세었을 수도 있는데, 이 경우는 뒤에 고쳤다(6a0ac67). 고친 뒤 캡처 없이 새 탭만 1번 여는 시험은 하지 않았다."),
  H2("7.2 AI 초안이 실제로 만들어지는 경로를 확인하지 못함"),
  P("AI 초안 단추를 누르면 오픈라우터가 HTTP 402로 응답하여 「실패」 안내가 나왔다. 원인은 오픈라우터 계정에 크레딧이 없기 때문이다. 실패 안내와 손으로 넣는 칸 안내는 확인하였으나, 초안이 실제로 만들어져 저장되는 경로는 한 번도 확인하지 못하였다."),
  H2("7.3 그 밖의 문제"),
  B("단계별 문서(PRD, 설계, 구현 계획, 시험 계획)를 단계마다 따로 커밋하지 못하고 1단계 구현 직후 한 번에 커밋하였다. 원인은 마감이 가까워 구현을 먼저 진행하였기 때문이다."),
  B("배포 앱의 키 노출 검사는 첫 화면의 스크립트만 검색하였다. 로그인한 뒤 화면의 스크립트는 검색하지 않았다."),
  B("화면 시험 대부분은 Playwright MCP가 아니라 데스크톱 앱의 내장 브라우저로 하였다. 채점용 비밀번호를 클로드가 입력하지 않으므로, 로그인이 필요한 흐름은 Playwright MCP로 자동화하지 못하였다."),
  B("리뷰어 에이전트가 지적한 「근거 문장이 한 글자여도 승인됨」은 받아들이지 않았다(2.2절 표 2)."),
];

ch.c8 = [
  H1("8. 결론"),
  H2("8.1 배운 점"),
  P("이번 과제를 통해 화면에서 버튼을 숨기는 것과 DB에서 실제 접근을 막는 것은 서로 다르다는 것을 배웠다. 화면에서 보이지 않더라도 직접 요청을 보내면 접근할 수 있기 때문에, 중요한 규칙은 화면이 아니라 서버와 DB에서 검사해야 한다는 것을 알게 되었다. 또한 클로드가 작업을 완료했다고 말하더라도 실제로 실행해 보면 예상과 다를 수 있다는 것을 경험했다. 특히 역할을 정한 뒤 머리글이 바뀌지 않는 문제와 승인한 문항의 근거가 자료와 달라지는 문제를 직접 확인하면서 결과를 검증하는 과정이 중요하다는 것을 배웠다. 화면 시험과 DB 시험도 각각 확인할 수 있는 범위가 다르다는 점을 새롭게 알게 되었다."),
  H2("8.2 느낀 점"),
  P("처음에는 역할을 정했는데도 머리글이 바뀌지 않아 당황스러웠다. 역할이 제대로 저장되지 않은 줄 알았지만 새로 고침을 한 뒤 정상적으로 표시되는 것을 보고 화면의 갱신에도 문제가 생길 수 있다는 것을 알게 되었다. 또한 리뷰어 에이전트가 지적한 문제를 실제 DB에서 재현했을 때는 예상하지 못했던 허점이 발견되어 놀라웠다. 단순히 지적을 받아들이는 데서 끝나는 것이 아니라 직접 실행하고 결과를 확인하는 과정이 의미 있었다. 다만 화면 이탈 횟수가 실제보다 많이 기록된 원인을 끝까지 찾지 못했고, AI 초안이 실제로 만들어져 저장되는 과정도 확인하지 못한 점은 아쉬움으로 남았다."),
  H2("8.3 다짐한 점"),
  P("다음에 프로젝트를 진행할 때는 PRD, 설계, 구현 계획, 시험 계획 등의 문서를 각 단계가 끝날 때마다 정리하고 커밋하겠다. 또한 실제로 확인하지 않은 내용을 확인했다고 작성하지 않고, 시험한 범위와 확인하지 못한 범위를 구분하여 기록하겠다. 문제가 발생했을 때는 여러 조건을 한꺼번에 바꾸기보다 조건을 하나씩 바꾸면서 원인을 찾아보겠다. 마감에 쫓기더라도 개발 과정과 시험 결과를 빠뜨리지 않고 기록하여, 나중에 다시 확인하거나 수정할 수 있도록 하겠다."),
];

ch.ref = [
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "참고 문헌", font: FONT, size: 32, bold: true })], spacing: { after: 240 }, heading: HeadingLevel.HEADING_1 }),
  ...[
    "1. 강맹규 원저, 신해웅 편집, 보고서 작성 지침, 2026.",
    "2. 기말 과제 공고: 공정한 온라인 퀴즈 대회 웹 앱 만들기(2026-12-04 보완판), e-class, 2026.",
    "3. 신해웅, 데이터과학미니프로젝트 강의 노트 7장, 2026.",
    "4. 신해웅, 데이터과학미니프로젝트 강의 노트 8장 「MCP로 클로드 코드의 한계 넘어서기(쇼핑 리스트 앱)」, 2026.",
    "5. Supabase, \"Row Level Security\", https://supabase.com/docs/guides/database/postgres/row-level-security, 2026.",
    "6. Vercel, Next.js 16.5.1 Documentation(node_modules/next/dist/docs), 2026.",
  ].map((t) => new Paragraph({ children: runs(t), spacing: { after: 120, line: 320 }, indent: { left: 400, hanging: 400 } })),
];

// ---------- 표제지와 목차 ----------
const coverRow = (k, v) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [
  new TextRun({ text: k + "  ", font: FONT, size: 24, color: "555555" }), ...runs(v, { size: 24 })] });
const cover = [
  new Paragraph({ spacing: { before: 2600 }, children: [] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "공정한 온라인 퀴즈 대회 웹 앱의 개발과 검증", font: FONT, size: 40, bold: true })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1600 }, children: [new TextRun({ text: "기말 과제 보고서", font: FONT, size: 26 })] }),
  coverRow("과목명", "데이터과학미니프로젝트"),
  coverRow("보고서 번호", "기말 과제"),
  coverRow("제출 기한", "2026년 12월 14일 23:59"),
  coverRow("제출 일자", "2026년 12월 12일"),
  coverRow("소속", "한양여자대학교 빅데이터학과"),
  coverRow("학번", "1926"),
  coverRow("성명", "김세란"),
];

const tocItems = [
  ["1. 서론", 0], ["2. 개발 절차와 도구", 0], ["2.1 개발 절차와 단계별 문서", 1], ["2.2 서브에이전트와 스킬", 1], ["2.3 MCP 활용", 1],
  ["3. 앱 구조", 0], ["3.1 접근 제한 방식", 1], ["3.2 DB 설계", 1], ["3.3 깃허브 로그인 설정", 1],
  ["4. 앱 화면 구성", 0], ["4.1 사용 순서", 1], ["4.2 안내", 1], ["4.3 되돌아가는 방법", 1],
  ["5. 시험 결과", 0],
  ["6. 클로드의 결과가 실제와 다른 곳", 0], ["6.1 사례 1: 역할을 정한 뒤 머리글이 바뀌지 않음", 1], ["6.2 사례 2: 같은 Supabase 프로젝트의 중간 과제 테이블이 외부에 열려 있음", 1], ["6.3 사례 3: 승인한 뒤 자료를 바꾸면 근거가 자료에 없는 문항이 쓰임", 1],
  ["7. 해결하지 못한 문제", 0], ["7.1 화면 이탈 횟수가 실제보다 많이 기록되었을 수 있음", 1], ["7.2 AI 초안이 실제로 만들어지는 경로를 확인하지 못함", 1], ["7.3 그 밖의 문제", 1],
  ["8. 결론", 0], ["8.1 배운 점", 1], ["8.2 느낀 점", 1], ["8.3 다짐한 점", 1],
  ["참고 문헌", 0],
];
const toc = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 360 }, children: [new TextRun({ text: "목차", font: FONT, size: 32, bold: true })] }),
  ...tocItems.map(([t, lv]) => new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W, leader: "dot" }],
    indent: { left: lv ? 400 : 0 }, spacing: { after: lv ? 60 : 120, before: lv ? 0 : 60 },
    children: [new TextRun({ text: t, font: FONT, size: lv ? 21 : 23, bold: !lv }), new TextRun({ text: "\t" + (TOC[t] ?? "0"), font: FONT, size: lv ? 21 : 23 })],
  })),
];

// ---------- 문서 ----------
const margin = { top: 1418, bottom: 1418, left: 1134, right: 1134, header: 708, footer: 708 };
const pageNumPara = () => new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] });
const chapters = [ch.c1, ch.c2, ch.c3, ch.c4, ch.c5, ch.c6, ch.c7, ch.c8, ch.ref];

const doc = new Document({
  creator: "김세란",
  title: "공정한 온라인 퀴즈 대회 웹 앱의 개발과 검증",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 0, after: 240 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 26, bold: true }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 23, bold: true }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [
    { level: 0, format: LevelFormat.BULLET, text: "▪", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 440, hanging: 260 } } } },
    { level: 1, format: LevelFormat.BULLET, text: "-", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 880, hanging: 260 } } } },
  ] }] },
  sections: [
    // 표제지·목차: 로마 숫자, 아래 가운데. 표제지에는 번호를 적지 않음
    { properties: { page: { size: { width: 11906, height: 16838 }, margin, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } }, titlePage: true },
      footers: { default: new Footer({ children: [pageNumPara()] }), first: new Footer({ children: [] }) },
      children: [...cover, new Paragraph({ children: [new PageBreak()] }), ...toc] },
    // 본문: 장마다 새 쪽, 아라비아 숫자, 위 가운데, 장의 첫 쪽에는 번호를 적지 않음
    ...chapters.map((c, i) => ({
      properties: { page: { size: { width: 11906, height: 16838 }, margin, pageNumbers: i === 0 ? { start: 1, formatType: NumberFormat.DECIMAL } : { formatType: NumberFormat.DECIMAL } }, titlePage: true },
      headers: { default: new Header({ children: [pageNumPara()] }), first: new Header({ children: [] }) },
      footers: { default: new Footer({ children: [] }), first: new Footer({ children: [] }) },
      children: c,
    })),
  ],
});

Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(OUT, buf); console.log("written", OUT, "figures", figNo, "tables", tabNo); });
