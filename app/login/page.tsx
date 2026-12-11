import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";
import Result from "@/components/Result";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const { user } = await getMe();
  if (user) redirect("/");
  return (
    <>
      <h1>로그인</h1>
      <Result message={r} />
      <LoginForm />
    </>
  );
}
