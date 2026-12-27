"use client";

import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";

import { CountUp } from "@/components/bp/count-up";
import type { Dashboard } from "@/lib/types";

const W = 960;
const H = 150;
const SLOTS = 96; // 24 hourly slots × 4 quarter-hours
const LIVE_SLOTS = 8; // the last two hours are the "live window"

/**
 * Custom SVG bar chart of today's verifications (IST). Past quarter-hours are light grey bars,
 * the live window is green, mismatches get a red cap, the rest of the day is hatched placeholder.
 * Empty past slots keep a 3 px stub so the day's shape stays readable.
 */
export function HourlyChart({ dashboard }: { dashboard: Dashboard }) {
  const t = useTranslations("console.overview.chart");
  const reduce = useReducedMotion();
  const q = dashboard.quarters;
  const nowSlot = dashboard.now_hour * 4 + Math.floor(dashboard.now_minute / 15);
  const max = Math.max(4, ...q.map((s) => s.total));
  const total = dashboard.metrics.verifications_today;
  const lastHour = q.slice(Math.max(0, nowSlot - 3), nowSlot + 1).reduce((a, s) => a + s.total, 0);
  const slotW = W / SLOTS;
  const barW = slotW * 0.5;
  const nowX = (nowSlot + (dashboard.now_minute % 15) / 15) * slotW;
  const plotTop = 26;
  const plotH = H - plotTop;

  return (
    <section aria-labelledby="chart-title" className="glass rounded-[26px] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="sm:w-48 sm:shrink-0">
          <h2 id="chart-title" className="text-[14px] text-muted-foreground">
            {t("title")}
          </h2>
          <p className="mt-1 flex items-baseline gap-1.5">
            <CountUp value={total} delay={0.9} startOnMount className="num text-[48px] font-medium leading-none" />
          </p>
          <ul className="mt-4 space-y-1 text-[12px] text-muted-foreground">
            <li className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-black/25 dark:bg-white/35" aria-hidden /> {t("legendVerified")}
            </li>
            <li className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-leaf" aria-hidden /> {t("legendLive")}
            </li>
            <li className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-danger" aria-hidden /> {t("legendFlagged")}
            </li>
            <li className="flex items-center gap-2">
              <span className="hatch size-2 rounded-full ring-1 ring-black/15 dark:ring-white/20" aria-hidden /> {t("legendPlanned")}
            </li>
          </ul>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-[190px] w-full min-w-[620px]" role="img" aria-label={t("aria", { total })}>
            <defs>
              <pattern id="bp-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" className="fill-black/[0.03] dark:fill-white/[0.04]" />
                <line x1="0" y1="0" x2="0" y2="5" className="stroke-black/15 dark:stroke-white/20" strokeWidth="1.4" />
              </pattern>
            </defs>
            {q.map((s, i) => {
              const x = i * slotW + (slotW - barW) / 2;
              const future = i > nowSlot;
              const live = !future && i > nowSlot - LIVE_SLOTS;
              const h = future ? 10 + 6 * Math.sin(i / 5) ** 2 : Math.max(3, (s.total / max) * (plotH - 8));
              const capH = !future && s.mismatch > 0 ? Math.max(3, (s.mismatch / max) * (plotH - 8)) : 0;
              return (
                <motion.g
                  key={s.slot}
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  style={{ transformOrigin: `0px ${H}px`, transformBox: "view-box" }}
                  transition={{ delay: 0.9 + i * 0.015, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                >
                  <rect
                    x={x}
                    y={H - h}
                    width={barW}
                    height={h}
                    rx={barW / 2}
                    className={future ? "" : live ? "fill-leaf" : "fill-black/15 dark:fill-white/25"}
                    fill={future ? "url(#bp-hatch)" : undefined}
                  >
                    {!future && (
                      <title>
                        {String(Math.floor(i / 4)).padStart(2, "0")}:{String((i % 4) * 15).padStart(2, "0")} — {s.total} ({s.mismatch} mismatch)
                      </title>
                    )}
                  </rect>
                  {capH > 0 && <rect x={x} y={H - h} width={barW} height={Math.min(capH, h)} rx={barW / 2} className="fill-danger" />}
                </motion.g>
              );
            })}
            {/* "Now" marker */}
            <motion.g initial={reduce ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1, duration: 0.4 }}>
              <line x1={nowX} x2={nowX} y1={20} y2={H} className="stroke-ink dark:stroke-white" strokeWidth={1.2} />
              <g transform={`translate(${Math.min(Math.max(nowX, 52), W - 52)}, 10)`}>
                <rect x={-50} y={-10} width={100} height={22} rx={11} className="fill-ink dark:fill-white" />
                <text x={0} y={5} textAnchor="middle" className="fill-white text-[11px] font-medium dark:fill-[#111418]">
                  {t("now", { rate: lastHour })}
                </text>
              </g>
            </motion.g>
            {Array.from({ length: 9 }, (_, k) => k * 3).map((hr) => (
              <text
                key={hr}
                x={Math.min(Math.max(hr * 4 * slotW, 16), W - 16)}
                y={H + 18}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {String(hr).padStart(2, "0")}:00
              </text>
            ))}
          </svg>
        </div>
      </div>
    </section>
  );
}
