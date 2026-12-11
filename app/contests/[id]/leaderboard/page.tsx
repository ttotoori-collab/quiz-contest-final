import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Row = { rank: number; display_name: string; score: number; elapsed: number };

// 순위표: 외부인도 볼 수 있음. 제한 시간 안에 제출한 응시만, 이메일 없이.
export default async function LeaderboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: contest }, { data }] = await Promise.all([
    supabase.from("qz_contests").select("title").eq("id", id).maybeSingle(),
    supabase.rpc("qz_leaderboard", { p_contest: id }),
  ]);
  if (!contest) notFound();
  const rows = (data ?? []) as Row[];
  return (
    <>
      <p><Link href={`/contests/${id}`}>← 대회 화면으로</Link></p>
      <h1>{contest.title} — 순위표</h1>
      <p className="muted">제한 시간(5분) 안에 제출한 응시만 보입니다. 점수가 같으면 문제 풀이에 걸린 시간이 짧은 사람이 앞섭니다.</p>
      {rows.length === 0 ? (
        <p className="muted">아직 순위가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr><th>순위</th><th>이름</th><th>점수</th><th>걸린 시간(초)</th></tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} data-testid="leaderboard-row">
                <td data-testid="rank">{row.rank}</td>
                <td data-testid="name">{row.display_name}</td>
                <td data-testid="score">{row.score}</td>
                <td data-testid="elapsed">{row.elapsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
