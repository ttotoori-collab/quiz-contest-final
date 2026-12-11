import { createClient } from "@/lib/supabase/server";

export type Profile = { user_id: string; display_name: string; role: "setter" | "player" };

// 로그인한 사용자와 프로필(역할)을 가져온다. 로그인하지 않았으면 user가 null.
export async function getMe() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("user_id, display_name, role")
    .eq("user_id", user.id)
    .maybeSingle();
  return { supabase, user, profile: (profile as Profile | null) ?? null };
}

// 결과 안내(result) 문구를 주소에 실어 보낸다.
export function withResult(path: string, message: string) {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}r=${encodeURIComponent(message)}`;
}
