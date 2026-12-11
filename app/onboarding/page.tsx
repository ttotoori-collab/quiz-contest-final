import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { chooseRole } from "@/app/actions";
import Result from "@/components/Result";

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const { user, profile } = await getMe();
  if (!user) redirect("/login");
  if (profile) redirect("/");
  const suggested = (user.user_metadata?.user_name || user.user_metadata?.name || "") as string;
  return (
    <>
      <h1>역할 정하기</h1>
      <Result message={r} />
      <div className="card">
        <p className="notice">역할은 한 번 정하면 바꿀 수 없습니다.</p>
        <form action={chooseRole}>
          <label className="field">
            <span>표시 이름(순위표에 보이는 이름)</span>
            <input type="text" name="display_name" required maxLength={40} defaultValue={suggested} />
          </label>
          <fieldset className="field">
            <legend>역할</legend>
            <label><input type="radio" name="role" value="player" required /> 응시자: 대회에 응시합니다</label>
            <br />
            <label><input type="radio" name="role" value="setter" /> 출제자: 대회를 개최하고 문항을 냅니다</label>
          </fieldset>
          <button type="submit" className="btn">정하기</button>
        </form>
      </div>
    </>
  );
}
