import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 깃허브 인증 뒤 돌아오는 곳: 받은 code를 로그인 세션으로 바꾼 뒤 첫 화면으로 보낸다.
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
  }
  return NextResponse.redirect(new URL("/login?r=" + encodeURIComponent("로그인 실패: 깃허브 인증을 마치지 못함"), url.origin));
}
