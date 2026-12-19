"use client";
import { useState } from "react";
import { useI18n } from "./I18nProvider";

export type Bar = { label: string; value: number; title: string };

/** Làm tròn đỉnh trục lên 1 / 2 / 5 × 10ⁿ */
function niceMax(v: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return ([1, 2, 5, 10].find((m) => m * base >= v) ?? 10) * base;
}

/** Biểu đồ cột. `onNavy`: đặt trên nền navy và chỉ tô nổi cột cuối (hôm nay). */
export default function BarChart({ data, height = 200, onNavy = false }: { data: Bar[]; height?: number; onNavy?: boolean }) {
  const { t, shortMoney } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const every = Math.ceil(data.length / 7);
  const line = onNavy ? "border-white/12" : "border-line";
  const ink = onNavy ? "text-white/70" : "text-muted";
  const at = hover === null ? 0 : ((hover + 0.5) / data.length) * 100;
  return (
    <div role="group" aria-label={t("Biểu đồ doanh thu")}>
      <div className="relative" style={{ height }} onPointerLeave={() => setHover(null)}>
        {[1, 0.5].map((g) => (
          <div key={g} className={`absolute inset-x-0 border-t ${line}`} style={{ bottom: `${g * 100}%` }}>
            <span className={`absolute left-0 top-1 text-[11px] tabular-nums ${ink}`}>{shortMoney(max * g)}</span>
          </div>
        ))}
        <div className={`absolute inset-0 flex items-end border-b pl-11 ${line}`}>
          {data.map((d, i) => (
            <div
              key={i}
              tabIndex={0}
              role="img"
              aria-label={d.title}
              className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
              onPointerEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              <div
                className={`bar-in w-full max-w-6 rounded-t transition-opacity ${!onNavy ? "bg-chart" : i === data.length - 1 ? "bg-accent" : "bg-[#6d8ca8]"} ${hover !== null && hover !== i ? "opacity-55" : ""}`}
                style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0, animationDelay: `${Math.min(i * 20, 400)}ms` }}
              />
            </div>
          ))}
        </div>
        {hover !== null && data[hover] && (
          <div className="pointer-events-none absolute left-11 right-0 top-0">
            <div className="absolute w-max max-w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-text shadow-lg" style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}>
              {data[hover].title}
            </div>
          </div>
        )}
      </div>
      <div className={`mt-2 flex pl-11 text-[11px] tabular-nums ${ink}`} aria-hidden>
        {data.map((d, i) => (
          <div key={i} className="relative h-4 min-w-0 flex-1">
            {(data.length - 1 - i) % every === 0 && <span className={`absolute whitespace-nowrap ${i === data.length - 1 && i > 0 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>{d.label}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
