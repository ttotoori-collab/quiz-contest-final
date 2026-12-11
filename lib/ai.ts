// AI 문항 초안 만들기(오픈라우터 호출). 키는 서버 환경 변수 OPENROUTER_API_KEY에만 둔다.
// 실패하면 예외를 던지고, 화면은 「실패」를 보여 주며 손으로 넣는 칸을 안내한다(강의 6장 실패 처리).

export type DraftQuestion = {
  body: string;
  choices: [string, string, string, string];
  correct: number; // 1~4
  criterion: string;
  evidence: string;
};

const SYSTEM_PROMPT = `너는 퀴즈 출제 도우미다. 사용자가 준 자료만 보고 4지선다 문항 초안을 만든다.
규칙:
- 자료에 없는 사실을 지어내지 않는다.
- evidence에는 정답의 근거가 되는 문장을 자료에서 한 글자도 바꾸지 말고 그대로 복사한다.
- 선택지 4개는 서로 달라야 한다.
- 문항이나 선택지에 「가장」「최초」「최고」「제일」「최대」「최소」가 들어가면 criterion에 무엇으로 잰 것인지, 언제 기준인지 적는다. 없으면 빈 문자열.
- correct는 정답 선택지 번호(1~4)다.
- 반드시 아래 JSON만 출력한다. 다른 말은 쓰지 않는다.
{"questions":[{"body":"...","choices":["...","...","...","..."],"correct":1,"criterion":"","evidence":"..."}]}`;

export async function generateDrafts(source: string, count = 5): Promise<DraftQuestion[]> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("AI 키가 설정되지 않음");
  if (!source.trim()) throw new Error("자료가 비어 있음");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  let res: Response;
  try {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `문항 ${count}개를 만들어라.\n\n자료:\n${source.slice(0, 12000)}` },
        ],
      }),
    });
  } catch (e) {
    throw new Error(controller.signal.aborted ? "AI 응답 시간이 초과됨" : `AI 호출 오류: ${(e as Error).message}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`AI 응답 오류(HTTP ${res.status})`);

  const data = await res.json().catch(() => null);
  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("AI 응답이 비어 있음");
  const jsonText = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let parsed: { questions?: unknown };
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("AI 응답을 해석할 수 없음");
  }
  const list = Array.isArray(parsed.questions) ? parsed.questions : [];
  const out: DraftQuestion[] = [];
  for (const raw of list) {
    const q = raw as Record<string, unknown>;
    const choices = Array.isArray(q.choices) ? q.choices.map((c) => String(c ?? "").trim()) : [];
    const correct = Number(q.correct);
    const body = String(q.body ?? "").trim();
    if (!body || choices.length !== 4 || choices.some((c) => !c) || !(correct >= 1 && correct <= 4)) continue;
    out.push({
      body,
      choices: choices as DraftQuestion["choices"],
      correct,
      criterion: String(q.criterion ?? "").trim(),
      evidence: String(q.evidence ?? "").trim(),
    });
  }
  if (out.length === 0) throw new Error("AI가 쓸 수 있는 초안을 만들지 못함");
  return out;
}
