import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { formatKst } from "@/lib/time";

type MyAnswers = {
  score: number;
  is_late: boolean;
  revealed: boolean;
  reveal_at: string;
  rows: { position: number; body: string; my_choice: string | null; correct_choice: string | null }[];
};

export default async function MyAnswersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getMe();
  if (!user) redirect("/login");
  const { data } = await supabase.rpc("qz_my_answers", { p_contest: id });
  const my = data as MyAnswers | null;

  return (
    <>
      <p><Link href={`/contests/${id}`}>← 대회 화면으로</Link></p>
      <h1>내 답안</h1>
      {!my ? (
        <p className="muted">제출한 답안이 없습니다.</p>
      ) : (
        <section data-testid="my-answers">
          <div className="card">
            내 점수: <strong data-testid="my-score">{my.score}</strong>
            {my.is_late && <span className="notice"> (지각 제출로 0점)</span>}
          </div>
          {!my.revealed && (
            <p className="muted">문항별 결과는 {formatKst(my.reveal_at)}에 공개됩니다.</p>
          )}
          <table>
            <thead>
              <tr>
                <th>번호</th><th>문항</th><th>내가 고른 것</th>{my.revealed && <th>정답</th>}
              </tr>
            </thead>
            <tbody>
              {my.rows.map((row, i) => (
                <tr key={i} data-testid="my-answer-row">
                  <td>{i + 1}</td>
                  <td>{row.body}</td>
                  <td data-testid="my-choice">{row.my_choice ?? "(고르지 않음)"}</td>
                  {my.revealed && <td data-testid="correct-choice">{row.correct_choice}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
