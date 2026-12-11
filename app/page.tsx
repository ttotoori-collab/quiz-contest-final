import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { contestStatus, formatKst, nowMs } from "@/lib/time";
import LoginForm from "@/components/LoginForm";
import Result from "@/components/Result";

type Contest = { id: string; title: string; starts_at: string; ends_at: string };

export default async function Home({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const { supabase, user, profile } = await getMe();
  if (user && !profile) redirect("/onboarding");

  // 시작 전·진행 중·끝난 대회를 모두, 개수 제한 없이 보여 준다.
  const { data } = await supabase
    .from("qz_contests")
    .select("id, title, starts_at, ends_at")
    .order("starts_at", { ascending: false });
  const contests = (data ?? []) as Contest[];
  const now = nowMs();

  return (
    <>
      <h1>퀴즈 대회</h1>
      <Result message={r} />
      {!user && <LoginForm />}
      {profile?.role === "setter" && (
        <p>
          <Link href="/contests/new" className="btn" data-testid="contest-new">새 대회 개최</Link>
        </p>
      )}
      <h2>대회 목록 ({contests.length}개)</h2>
      {contests.length === 0 ? (
        <p className="muted">아직 대회가 없습니다.</p>
      ) : (
        <ul className="list">
          {contests.map((c) => {
            const st = contestStatus(c.starts_at, c.ends_at, now);
            const cls = st === "진행 중" ? "run" : st === "시작 전" ? "before" : "end";
            return (
              <li key={c.id}>
                <div className="row">
                  <span className={`badge ${cls}`}>{st}</span>
                  <Link href={`/contests/${c.id}`} data-testid="contest-link">{c.title}</Link>
                </div>
                <div className="muted">
                  {formatKst(c.starts_at)} ~ {formatKst(c.ends_at)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
