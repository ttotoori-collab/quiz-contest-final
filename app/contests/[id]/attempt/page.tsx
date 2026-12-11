import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { submitAttempt } from "@/app/actions";
import Result from "@/components/Result";
import AttemptLive from "@/components/AttemptLive";

type Item = {
  question_id: string;
  position: number;
  body: string;
  choices: { n: number; text: string }[];
  chosen: number | null;
};
type AttemptData = {
  id: string;
  contest_id: string;
  title: string;
  started_at: string;
  submitted_at: string | null;
  is_late: boolean;
  score: number | null;
  leave_count: number;
  now: string;
  deadline: string;
  items: Item[];
};

const MARK = ["①", "②", "③", "④"];

export default async function AttemptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { id } = await params;
  const { r } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getMe();
  if (!user) redirect("/login");

  const { data: row } = await supabase
    .from("qz_attempts")
    .select("id")
    .eq("contest_id", id)
    .eq("player_id", user.id)
    .maybeSingle();
  if (!row) redirect(`/contests/${id}`);

  const { data, error } = await supabase.rpc("qz_get_attempt", { p_attempt: row.id });
  if (error || !data) redirect(`/contests/${id}?r=` + encodeURIComponent("막힘: 응시를 불러올 수 없음"));
  const a = data as AttemptData;

  // 제출했으면 결과만 보여 준다(제출한 답안은 고칠 수 없음).
  if (a.submitted_at) {
    const msg = a.is_late
      ? "지각: 제한 시간이 지난 뒤 제출하여 0점으로 기록했습니다. 순위표에는 들어가지 않습니다."
      : "제출: 답안을 냈습니다. 내 답안 화면에서 점수를 확인하세요.";
    return (
      <>
        <p><Link href={`/contests/${id}`}>← 대회 화면으로</Link></p>
        <h1>{a.title}</h1>
        <Result message={msg} />
        <Link href={`/contests/${id}/my`} className="btn" data-testid="my-answers-link">내 답안과 점수 보기</Link>
      </>
    );
  }

  return (
    <>
      <p><Link href={`/contests/${id}`}>← 대회 화면으로</Link></p>
      <h1>{a.title} — 응시</h1>
      <Result message={r} />
      <AttemptLive attemptId={a.id} deadline={a.deadline} serverNow={a.now} initialLeaves={a.leave_count} />
      <form action={submitAttempt}>
        <input type="hidden" name="contest_id" value={id} />
        <input type="hidden" name="attempt_id" value={a.id} />
        {a.items.map((it, idx) => (
          <fieldset className="card" key={it.question_id} data-testid="attempt-question">
            <legend><strong>{idx + 1}. {it.body}</strong></legend>
            <ul className="choices">
              {it.choices.map((c, i) => (
                <li key={c.n}>
                  <label data-testid="answer-choice">
                    <input type="radio" name={`q_${it.question_id}`} value={c.n} />
                    <span>{MARK[i]} {c.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
        <button type="submit" className="btn" data-testid="submit-answers">답안 제출</button>
        <p className="muted">제출한 답안은 고칠 수 없습니다.</p>
      </form>
    </>
  );
}
