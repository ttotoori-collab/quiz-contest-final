import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { createContest } from "@/app/actions";
import Result from "@/components/Result";

export default async function NewContest({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const { user, profile } = await getMe();
  if (!user) redirect("/login");
  if (profile?.role !== "setter") redirect("/?r=" + encodeURIComponent("막힘: 출제자만 대회를 개최할 수 있음"));
  return (
    <>
      <p><Link href="/">← 대회 목록으로</Link></p>
      <h1>새 대회 개최</h1>
      <Result message={r} />
      <form action={createContest} className="card">
        <label className="field">
          <span>대회 이름</span>
          <input type="text" name="title" required maxLength={100} data-testid="contest-title" />
        </label>
        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span>시작 시각(한국 시각)</span>
            <input type="datetime-local" name="starts_at" required data-testid="contest-starts" />
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span>종료 시각(한국 시각)</span>
            <input type="datetime-local" name="ends_at" required data-testid="contest-ends" />
          </label>
        </div>
        <p className="muted">대회 길이는 6분 이상 24시간 이하입니다. 시작 시각은 지금 이후여야 하고, 시작한 뒤에는 고칠 수 없습니다.</p>
        <label className="field">
          <span>대회 자료(선택: 나중에 대회 화면에서 넣어도 됩니다)</span>
          <textarea name="source_text" />
        </label>
        <button type="submit" className="btn" data-testid="contest-save">저장</button>
      </form>
    </>
  );
}
