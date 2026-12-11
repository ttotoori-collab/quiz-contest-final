"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getMe, withResult } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseKst } from "@/lib/time";
import { generateDrafts } from "@/lib/ai";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const blocked = (msg: string) => `막힘: ${msg}`;

// 주소 안의 대회 id가 uuid 모양인지 확인(다른 경로로 튀지 않게)
function contestPath(id: string, sub = "") {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return "/";
  return `/contests/${id}${sub}`;
}

// 머리글(app/layout.tsx)은 페이지를 옮겨도 다시 그리지 않으므로, 로그인·로그아웃·역할 정하기 뒤에는
// 레이아웃까지 무효화해 머리글의 이름·역할·로그인 단추가 바로 바뀌게 한다.
function refreshHeader() {
  revalidatePath("/", "layout");
}

// ---------- 로그인 ----------

export async function signInWithPassword(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(fd, "email").trim(),
    password: str(fd, "password"),
  });
  if (error) redirect(withResult("/login", "로그인 실패: 이메일이나 비밀번호를 확인하세요"));
  refreshHeader();
  redirect("/");
}

export async function signInWithGithub() {
  const supabase = await createClient();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${proto}://${host}/auth/callback` },
  });
  if (error || !data.url) redirect(withResult("/login", "로그인 실패: 깃허브 로그인을 시작하지 못함"));
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  refreshHeader();
  redirect("/");
}

export async function chooseRole(fd: FormData) {
  const { supabase, user } = await getMe();
  if (!user) redirect("/login");
  const { error } = await supabase.rpc("qz_choose_role", {
    p_role: str(fd, "role"),
    p_display_name: str(fd, "display_name"),
  });
  if (error) redirect(withResult("/onboarding", blocked(error.message)));
  refreshHeader();
  redirect("/");
}

// ---------- 대회 ----------

export async function createContest(fd: FormData) {
  const { supabase, profile } = await getMe();
  if (profile?.role !== "setter") redirect(withResult("/", blocked("출제자만 대회를 개최할 수 있음")));
  const starts = parseKst(str(fd, "starts_at"));
  const ends = parseKst(str(fd, "ends_at"));
  if (!starts || !ends) redirect(withResult("/contests/new", blocked("시각 형식이 올바르지 않음")));
  const { data, error } = await supabase.rpc("qz_create_contest", {
    p_title: str(fd, "title"),
    p_starts_at: starts,
    p_ends_at: ends,
    p_source: str(fd, "source_text"),
  });
  if (error) redirect(withResult("/contests/new", blocked(error.message)));
  redirect(withResult(contestPath(String(data)), "저장: 대회를 개최했습니다"));
}

export async function saveSource(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_save_source", { p_contest: id, p_text: str(fd, "source_text") });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(withResult(contestPath(id), "저장: 자료를 저장했습니다"));
}

export async function aiDraft(fd: FormData) {
  const id = str(fd, "contest_id");
  const source = str(fd, "source_text");
  const supabase = await createClient();
  // 자료 칸에 적힌 글을 먼저 저장한 뒤 그 자료로 초안을 만든다.
  const saved = await supabase.rpc("qz_save_source", { p_contest: id, p_text: source });
  if (saved.error) redirect(withResult(contestPath(id), blocked(saved.error.message)));

  let drafts;
  try {
    drafts = await generateDrafts(source);
  } catch (e) {
    redirect(
      withResult(
        contestPath(id),
        `실패: AI 초안을 만들지 못했습니다(${(e as Error).message}). 아래 「문항 직접 넣기」 칸으로 문항을 등록하세요.`,
      ),
    );
  }
  let made = 0;
  for (const d of drafts) {
    const { error } = await supabase.rpc("qz_save_question", {
      p_contest: id,
      p_body: d.body,
      p_choices: d.choices,
      p_correct: d.correct,
      p_criterion: d.criterion,
      p_evidence: d.evidence,
      p_evidence_source: "",
      p_origin: "ai",
    });
    if (!error) made++;
  }
  if (made === 0) {
    redirect(withResult(contestPath(id), "실패: AI 초안을 저장하지 못했습니다. 아래 「문항 직접 넣기」 칸으로 문항을 등록하세요."));
  }
  redirect(
    withResult(
      contestPath(id),
      `초안: AI 초안 ${made}개를 만들었습니다. 근거의 출처를 채우고 내용을 확인한 뒤 승인하세요.`,
    ),
  );
}

function readQuestion(fd: FormData) {
  return {
    p_body: str(fd, "body"),
    p_choices: [1, 2, 3, 4].map((n) => str(fd, `choice_${n}`)),
    p_correct: Number(str(fd, "correct")),
    p_criterion: str(fd, "criterion"),
    p_evidence: str(fd, "evidence"),
    p_evidence_source: str(fd, "evidence_source"),
  };
}

export async function saveQuestion(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_save_question", { p_contest: id, ...readQuestion(fd), p_origin: "manual" });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(withResult(contestPath(id), "저장: 문항을 초안으로 저장했습니다"));
}

export async function updateQuestion(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_update_question", { p_question: str(fd, "question_id"), ...readQuestion(fd) });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(withResult(contestPath(id), "저장: 초안을 고쳤습니다"));
}

export async function deleteQuestion(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_delete_question", { p_question: str(fd, "question_id") });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(withResult(contestPath(id), "삭제: 초안을 지웠습니다"));
}

export async function approveQuestion(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_approve_question", { p_question: str(fd, "question_id") });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(withResult(contestPath(id), "승인: 문항을 승인했습니다"));
}

// ---------- 응시 ----------

export async function startAttempt(fd: FormData) {
  const id = str(fd, "contest_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_start_attempt", { p_contest: id });
  if (error) redirect(withResult(contestPath(id), blocked(error.message)));
  redirect(contestPath(id, "/attempt"));
}

export async function submitAttempt(fd: FormData) {
  const contestId = str(fd, "contest_id");
  const attemptId = str(fd, "attempt_id");
  const answers: Record<string, number> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("q_")) answers[k.slice(2)] = Number(v);
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_submit_attempt", { p_attempt: attemptId, p_answers: answers });
  if (error) redirect(withResult(contestPath(contestId, "/attempt"), blocked(error.message)));
  redirect(contestPath(contestId, "/attempt"));
}

// 응시 화면을 벗어날 때 브라우저가 부른다. 새 횟수를 돌려줌.
export async function recordLeave(attemptId: string): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_record_leave", { p_attempt: attemptId });
  if (error) return null;
  return Number(data);
}
