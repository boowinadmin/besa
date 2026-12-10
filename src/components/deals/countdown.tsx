"use client";

import { useEffect, useState } from "react";

/** Live hh:mm:ss countdown to auto-release. */
export function Countdown({ until, label }: { until: string; label: string }) {
  const target = new Date(until).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const left = Math.max(0, target - (now ?? target));
  const h = Math.floor(left / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="flex items-baseline justify-between gap-2 rounded-lg bg-sky-50 px-4 py-3 text-sky-900 dark:bg-sky-950 dark:text-sky-100">
      <span className="text-sm">{label}</span>
      <span className="font-mono text-lg font-semibold tabular-nums" suppressHydrationWarning>
        {now === null ? "--:--:--" : `${pad(h)}:${pad(m)}:${pad(s)}`}
      </span>
    </p>
  );
}
