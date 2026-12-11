// 시각 칸의 값을 한국 시각(KST)으로 읽는다.
// - datetime-local 값 "2026-12-15T09:00" 처럼 시간대가 없으면 +09:00을 붙인다.
// - "2026-12-15T09:00:00+09:00" 처럼 시간대가 있으면 그대로 쓴다.
// Vercel 서버는 UTC로 돌기 때문에 시간대 없는 값을 new Date()로 바로 읽으면 9시간 어긋난다.
export function parseKst(input: string): string | null {
  const s = (input ?? "").trim();
  if (!s) return null;
  let iso = s;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
    iso = s.replace(" ", "T");
    if (/T\d{2}:\d{2}$/.test(iso)) iso += ":00";
    iso += "+09:00";
  }
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const fmt = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatKst(value: string | Date): string {
  return fmt.format(new Date(value)) + " (한국 시각)";
}

export type ContestStatus = "시작 전" | "진행 중" | "끝남";
export function contestStatus(startsAt: string, endsAt: string, now = Date.now()): ContestStatus {
  if (now < new Date(startsAt).getTime()) return "시작 전";
  if (now < new Date(endsAt).getTime()) return "진행 중";
  return "끝남";
}

export const TIME_LIMIT_MS = 5 * 60 * 1000;

// 서버가 화면을 만드는 시각(표시용). 규칙 검사는 DB의 now()로 한다.
export function nowMs() {
  return Date.now();
}
