"use client";

import { useEffect, useRef, useState } from "react";
import { recordLeave } from "@/app/actions";

// 남은 시간 표시와 응시 화면 이탈 기록.
// 이탈: 다른 탭으로 옮기거나(visibilitychange) 다른 창으로 옮길 때(blur). 한 번 벗어나면 돌아올 때까지 1번만 센다.
// 앱은 이탈을 막지 않고 기록만 한다. 시간이 지나도 자동 제출하지 않는다(지각 제출은 제출 단추로 낼 수 있어야 함).
export default function AttemptLive({
  attemptId,
  deadline,
  serverNow,
  initialLeaves,
}: {
  attemptId: string;
  deadline: string;
  serverNow: string;
  initialLeaves: number;
}) {
  const [leaves, setLeaves] = useState(initialLeaves);
  const [left, setLeft] = useState<number | null>(null);
  const away = useRef(false);

  useEffect(() => {
    // 서버 시각과 브라우저 시각의 차이를 보정한다.
    const offset = new Date(serverNow).getTime() - Date.now();
    const end = new Date(deadline).getTime();
    const tick = () => setLeft(Math.max(0, Math.floor((end - (Date.now() + offset)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline, serverNow]);

  useEffect(() => {
    const leave = async () => {
      if (away.current) return;
      away.current = true;
      const n = await recordLeave(attemptId).catch(() => null);
      if (typeof n === "number") setLeaves(n);
    };
    const back = () => {
      if (document.visibilityState === "visible") away.current = false;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leave();
      else if (document.hasFocus()) back();
    };
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [attemptId]);

  const late = left === 0;
  return (
    <div className="card">
      <div className={`timer ${late ? "late" : ""}`}>
        {left === null
          ? "남은 시간 계산 중…"
          : late
            ? "제한 시간(5분)이 지났습니다. 지금 내면 지각 제출로 0점 처리되고 순위표에 들어가지 않습니다."
            : `남은 시간 ${Math.floor(left / 60)}분 ${String(left % 60).padStart(2, "0")}초`}
      </div>
      <div className="notice">응시 화면을 {leaves}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</div>
    </div>
  );
}
