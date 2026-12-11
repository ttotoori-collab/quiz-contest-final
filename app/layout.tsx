import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getMe } from "@/lib/auth";
import { signOut } from "@/app/actions";

export const metadata: Metadata = {
  title: "공정한 퀴즈 대회",
  description: "기말 과제: 공정한 온라인 퀴즈 대회 웹 앱",
};

const ROLE_LABEL = { setter: "출제자", player: "응시자" } as const;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getMe();
  const sha = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7);
  return (
    <html lang="ko">
      <body>
        <header className="top">
          <Link href="/" className="brand">공정한 퀴즈 대회</Link>
          <nav>
            {user ? (
              <>
                <span className="who">
                  {profile ? `${profile.display_name} (${ROLE_LABEL[profile.role]})` : "역할을 아직 정하지 않음"}
                </span>
                <form action={signOut}>
                  <button type="submit" data-testid="logout" className="btn ghost">로그아웃</button>
                </form>
              </>
            ) : (
              <Link href="/login" className="btn ghost">로그인</Link>
            )}
          </nav>
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot">
          <span>판: <code data-testid="build-sha">{sha}</code></span>
          <span data-testid="submitter">1926 김세란</span>
        </footer>
      </body>
    </html>
  );
}
