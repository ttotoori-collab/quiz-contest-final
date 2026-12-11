import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { contestStatus, formatKst, nowMs } from "@/lib/time";
import {
  aiDraft,
  approveQuestion,
  deleteQuestion,
  saveQuestion,
  saveSource,
  startAttempt,
  updateQuestion,
} from "@/app/actions";
import Result from "@/components/Result";

// AI 초안 호출이 오래 걸릴 수 있어 함수 실행 시간을 늘린다.
export const maxDuration = 60;

type Contest = { id: string; setter_id: string; title: string; starts_at: string; ends_at: string };
type Question = {
  id: string;
  body: string;
  choices: string[];
  correct_choice: number;
  approved: boolean;
  criterion: string;
  evidence: string;
  evidence_source: string;
  origin: "manual" | "ai";
};
type AttemptRow = {
  display_name: string;
  started_at: string;
  submitted_at: string | null;
  is_late: boolean;
  score: number | null;
  leave_count: number;
};

export default async function ContestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { id } = await params;
  const { r } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, user, profile } = await getMe();
  const { data } = await supabase
    .from("qz_contests")
    .select("id, setter_id, title, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  const contest = data as Contest | null;
  if (!contest) notFound();

  const status = contestStatus(contest.starts_at, contest.ends_at);
  const isOwner = !!user && contest.setter_id === user.id;

  return (
    <>
      <p><Link href="/">← 대회 목록으로</Link></p>
      <h1>{contest.title}</h1>
      <div className="card">
        <div>상태: <strong>{status}</strong></div>
        <div>시작 시각: {formatKst(contest.starts_at)}</div>
        <div>종료 시각: {formatKst(contest.ends_at)}</div>
        <div className="muted">응시 제한 시간은 모든 응시자에게 5분입니다. 정답은 종료 시각 5분 뒤에 공개됩니다.</div>
      </div>
      <Result message={r} />
      <p>
        <Link href={`/contests/${id}/leaderboard`} data-testid="leaderboard-link">순위표 보기</Link>
      </p>

      {isOwner && <SetterPanel contest={contest} />}
      {!isOwner && profile?.role === "player" && <PlayerPanel contestId={id} userId={user!.id} />}
      {!isOwner && profile?.role === "setter" && (
        <p className="muted">출제자 계정은 응시할 수 없습니다.</p>
      )}
      {!user && (
        <p className="muted">
          응시하려면 <Link href="/login">로그인</Link>하세요.
        </p>
      )}
    </>
  );
}

async function PlayerPanel({ contestId, userId }: { contestId: string; userId: string }) {
  const { supabase } = await getMe();
  const { data: attempt } = await supabase
    .from("qz_attempts")
    .select("id, submitted_at")
    .eq("contest_id", contestId)
    .eq("player_id", userId)
    .maybeSingle();

  if (attempt?.submitted_at) {
    return (
      <div className="card">
        <p>이 대회에 이미 응시하고 답안을 냈습니다. 한 대회에는 한 번만 응시할 수 있습니다.</p>
        <Link href={`/contests/${contestId}/my`} className="btn" data-testid="my-answers-link">내 답안과 점수 보기</Link>
      </div>
    );
  }
  if (attempt) {
    return (
      <div className="card">
        <p>응시 중입니다. 같은 응시를 이어서 풉니다.</p>
        <Link href={`/contests/${contestId}/attempt`} className="btn">응시 이어 풀기</Link>
      </div>
    );
  }
  return (
    <div className="card">
      <p>응시를 시작하면 5분 안에 답안을 내야 합니다. 응시는 한 번만 할 수 있습니다.</p>
      <form action={startAttempt}>
        <input type="hidden" name="contest_id" value={contestId} />
        <button type="submit" className="btn" data-testid="start-attempt">응시 시작</button>
      </form>
    </div>
  );
}

async function SetterPanel({ contest }: { contest: Contest }) {
  const { supabase } = await getMe();
  const editable = nowMs() < new Date(contest.starts_at).getTime();
  const [{ data: src }, { data: qs }, { data: attempts }] = await Promise.all([
    supabase.from("qz_contest_sources").select("source_text").eq("contest_id", contest.id).maybeSingle(),
    supabase
      .from("qz_questions")
      .select("id, body, choices, correct_choice, approved, criterion, evidence, evidence_source, origin")
      .eq("contest_id", contest.id)
      .order("created_at", { ascending: true }),
    supabase.rpc("qz_attempt_list", { p_contest: contest.id }),
  ]);
  const questions = (qs ?? []) as Question[];
  const drafts = questions.filter((q) => !q.approved);
  const approved = questions.filter((q) => q.approved);
  const list = (attempts ?? []) as AttemptRow[];

  return (
    <>
      <h2>출제자 화면</h2>
      {!editable && (
        <p className="notice">대회가 시작되어 자료, 문항, 승인, 시각을 더 이상 바꿀 수 없습니다.</p>
      )}
      <p className="muted">
        승인한 문항 {approved.length}개 / 응시하려면 승인한 문항이 5~20개여야 합니다.
      </p>

      {editable && (
        <>
          <h3>대회 자료</h3>
          <form className="card">
            <input type="hidden" name="contest_id" value={contest.id} />
            <label className="field">
              <span>자료(글을 붙여 넣으세요. 근거 문장은 이 자료에 그대로 있어야 승인됩니다)</span>
              <textarea name="source_text" defaultValue={src?.source_text ?? ""} rows={6} data-testid="source-text" />
            </label>
            <div className="row">
              <button type="submit" formAction={saveSource} className="btn ghost" data-testid="source-save">자료 저장</button>
              <button type="submit" formAction={aiDraft} className="btn" data-testid="ai-draft">이 자료로 AI 초안 만들기</button>
            </div>
          </form>

          <h3 id="manual">문항 직접 넣기</h3>
          <form action={saveQuestion} className="card">
            <input type="hidden" name="contest_id" value={contest.id} />
            <QuestionFields testids />
            <button type="submit" className="btn" data-testid="question-save">초안으로 저장</button>
          </form>
        </>
      )}

      <h2>초안 ({drafts.length}개)</h2>
      {drafts.length === 0 && <p className="muted">초안이 없습니다.</p>}
      {drafts.map((q) => (
        <div className="card" key={q.id}>
          <p><strong>{q.body}</strong> {q.origin === "ai" && <span className="badge">AI 초안</span>}</p>
          <ol>
            {q.choices.map((c, i) => (
              <li key={i}>{c}{i + 1 === q.correct_choice ? " ← 정답" : ""}</li>
            ))}
          </ol>
          <div className="muted">판단 기준: {q.criterion || "(없음)"}</div>
          <div className="muted">근거 문장: {q.evidence || "(없음)"}</div>
          <div className="muted">근거의 출처: {q.evidence_source || "(없음)"}</div>
          {editable && (
            <>
              <div className="row" style={{ marginTop: 10 }}>
                <form action={approveQuestion}>
                  <input type="hidden" name="contest_id" value={contest.id} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <button type="submit" className="btn" data-testid="question-approve">승인</button>
                </form>
                <form action={deleteQuestion}>
                  <input type="hidden" name="contest_id" value={contest.id} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <button type="submit" className="btn danger">초안 지우기</button>
                </form>
              </div>
              <details style={{ marginTop: 10 }}>
                <summary>초안 고치기</summary>
                <form action={updateQuestion}>
                  <input type="hidden" name="contest_id" value={contest.id} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <QuestionFields q={q} />
                  <button type="submit" className="btn ghost">고친 내용 저장</button>
                </form>
              </details>
            </>
          )}
        </div>
      ))}

      <h2>승인한 문항 ({approved.length}개)</h2>
      {approved.length === 0 && <p className="muted">승인한 문항이 없습니다.</p>}
      {approved.map((q) => (
        <div className="card" key={q.id}>
          <p><strong>{q.body}</strong> <span className="badge run">승인됨</span></p>
          <ol>
            {q.choices.map((c, i) => (
              <li key={i}>{c}{i + 1 === q.correct_choice ? " ← 정답" : ""}</li>
            ))}
          </ol>
        </div>
      ))}

      <h2>응시 목록</h2>
      {list.length === 0 ? (
        <p className="muted">아직 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>이름</th><th>시작</th><th>제출</th><th>점수</th><th>화면 이탈 횟수</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a, i) => (
              <tr key={i}>
                <td>{a.display_name}</td>
                <td>{formatKst(a.started_at)}</td>
                <td>{a.submitted_at ? `${formatKst(a.submitted_at)}${a.is_late ? " (지각)" : ""}` : "미제출"}</td>
                <td>{a.score ?? "-"}</td>
                <td data-testid="leave-count">{a.leave_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">화면 이탈 횟수가 많은 응시자는 앱 밖에서 따로 상황을 확인하세요. 이 횟수는 점수에 영향을 주지 않습니다.</p>
    </>
  );
}

// 문항 입력 칸. 새 문항 양식에만 채점용 표지를 붙인다(초안 고치기 칸에는 붙이지 않음: 표지가 겹치면 채점 프로그램이 헷갈림).
function QuestionFields({ q, testids = false }: { q?: Question; testids?: boolean }) {
  const t = (name: string) => (testids ? { "data-testid": name } : {});
  return (
    <>
      <label className="field">
        <span>본문</span>
        <textarea name="body" required defaultValue={q?.body ?? ""} rows={2} {...t("question-body")} />
      </label>
      {[1, 2, 3, 4].map((n) => (
        <label className="field" key={n}>
          <span>선택지 {n}</span>
          <input type="text" name={`choice_${n}`} required defaultValue={q?.choices[n - 1] ?? ""} {...t(`question-choice-${n}`)} />
        </label>
      ))}
      <label className="field">
        <span>정답(선택지 번호)</span>
        <select name="correct" required defaultValue={q ? String(q.correct_choice) : ""} {...t("question-correct")}>
          <option value="" disabled>고르세요</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4">4</option>
        </select>
      </label>
      <label className="field">
        <span>판단 기준(「가장·최초·최고·제일·최대·최소」가 있으면 필수: 무엇으로 잰 것인지, 언제 기준인지)</span>
        <input type="text" name="criterion" defaultValue={q?.criterion ?? ""} {...t("question-criterion")} />
      </label>
      <label className="field">
        <span>근거 문장(대회 자료에서 그대로 복사)</span>
        <textarea name="evidence" defaultValue={q?.evidence ?? ""} rows={2} {...t("question-evidence")} />
      </label>
      <label className="field">
        <span>근거의 출처(자료를 어디서 가져왔는지)</span>
        <input type="text" name="evidence_source" defaultValue={q?.evidence_source ?? ""} {...t("question-evidence-source")} />
      </label>
    </>
  );
}
