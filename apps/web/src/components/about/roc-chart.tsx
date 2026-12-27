"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { formatNum, formatRate, niceTicks, useWidth } from "@/components/about/chart-utils";
import type { EvalResults } from "@/lib/types";
import { cn } from "@/lib/utils";

const ML = 60;
const MR = 16;
const MT = 16;
const MB = 48;
/** On the log axis, FAR = 0 can't be placed, so zero gets its own narrow band at the left edge. */
const ZERO_BAND = 40;

type Pt = EvalResults["roc"][number];
type Scale = "log" | "linear";

/**
 * Index of the ROC point in force at T_accept. The eval file stores one point per distinct (FAR, TPR)
 * step, labelled with the lowest threshold of that step, so the operating point is the point with the
 * largest threshold that is still ≤ T_accept (falling back to the closest threshold).
 */
export function operatingIndex(pts: Pt[], tAccept: number): number {
  let best = -1;
  pts.forEach((p, i) => {
    if (p.threshold <= tAccept && (best < 0 || p.threshold > pts[best].threshold)) best = i;
  });
  if (best >= 0) return best;
  let bestD = Infinity;
  pts.forEach((p, i) => {
    const d = Math.abs(p.threshold - tAccept);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * ROC from the eval file: FAR on x (log by default, since good systems live near FAR = 0; linear on
 * request) and TPR on y. Hover or arrow keys read out each point; the table view has all of them.
 */
export function RocChart({ roc, tAccept }: { roc: EvalResults["roc"]; tAccept: number }) {
  const t = useTranslations("about.results.charts");
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const titleId = useId();
  const descId = useId();
  const [scale, setScale] = useState<Scale>("log");
  const pts = useMemo(
    () =>
      (roc ?? [])
        .filter((p) => Number.isFinite(p.far) && Number.isFinite(p.tpr))
        .slice()
        .sort((a, b) => a.far - b.far || a.tpr - b.tpr || b.threshold - a.threshold),
    [roc],
  );
  const op = operatingIndex(pts, tAccept);
  const [active, setActive] = useState<number | null>(null);
  if (pts.length === 0) return null;

  const W = Math.max(260, width);
  const plot = Math.min(W - ML - MR, 340);
  const H = MT + plot + MB;
  const sy = (v: number) => MT + (1 - v) * plot;

  const positive = pts.map((p) => p.far).filter((f) => f > 0);
  const minExp = Math.max(-6, positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -3);
  const logX = (v: number) =>
    v <= 0 ? ML + 10 : ML + ZERO_BAND + ((Math.log10(v) - minExp) / (0 - minExp || 1)) * (plot - ZERO_BAND);
  const sx = scale === "log" ? logX : (v: number) => ML + v * plot;
  const xTicks: { v: number; label: string }[] =
    scale === "log"
      ? [{ v: 0, label: "0" }, ...Array.from({ length: -minExp + 1 }, (_, i) => 10 ** (minExp + i)).map((v) => ({ v, label: formatRate(v) }))]
      : niceTicks(0, 1, 4).map((v) => ({ v, label: formatRate(v) }));
  const yTicks = niceTicks(0, 1, 4);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.far).toFixed(1)},${sy(p.tpr).toFixed(1)}`).join("");
  const chance =
    scale === "log"
      ? Array.from({ length: 41 }, (_, i) => 10 ** (minExp + (i / 40) * -minExp))
          .map((v, i) => `${i ? "L" : "M"}${sx(v).toFixed(1)},${sy(v).toFixed(1)}`)
          .join("")
      : `M${sx(0)},${sy(0)}L${sx(1)},${sy(1)}`;
  const opPt = op >= 0 ? pts[op] : null;

  function nearest(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    let best = 0;
    let bestD = Infinity;
    pts.forEach((p, i) => {
      const dd = (sx(p.far) - x) ** 2 + (sy(p.tpr) - y) ** 2;
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    });
    setActive(best);
  }

  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const cur = active ?? (op >= 0 ? op : 0);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? pts.length - 1
          : e.key === "ArrowLeft" || e.key === "ArrowDown"
            ? Math.max(0, cur - 1)
            : Math.min(pts.length - 1, cur + 1);
    setActive(next);
  }

  const describe = (p: Pt) => t("rocPoint", { threshold: formatNum(p.threshold), far: formatRate(p.far), tpr: formatRate(p.tpr) });
  const summary = opPt
    ? t("rocSummary", { n: pts.length, threshold: formatNum(tAccept), far: formatRate(opPt.far), tpr: formatRate(opPt.tpr) })
    : t("rocDesc");
  const labelRight = opPt ? sx(opPt.far) > ML + plot * 0.6 : false;

  return (
    <div ref={ref} className="relative w-full">
      <div className="mb-2 flex items-center gap-2 text-xs" role="group" aria-label={t("rocScale")}>
        <span className="text-muted-foreground">{t("rocScale")}</span>
        <span className="inline-flex rounded-full border border-hairline bg-white/50 p-0.5 dark:bg-white/5">
          {(["log", "linear"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scale === s}
              onClick={() => setScale(s)}
              className={cn(
                "h-7 rounded-full px-3 font-medium text-foreground/70 transition hover:text-foreground",
                scale === s && "bg-foreground text-background hover:text-background",
              )}
            >
              {t(s)}
            </button>
          ))}
        </span>
      </div>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        tabIndex={0}
        className="block max-w-full touch-pan-y select-none rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
        onPointerMove={nearest}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <title id={titleId}>{t("rocTitle")}</title>
        <desc id={descId}>
          {summary} {scale === "log" ? t("rocXLog") : t("rocX")}. {t("rocKeys")}
        </desc>
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={ML} x2={ML + plot} y1={sy(v)} y2={sy(v)} className="stroke-foreground/10" strokeWidth={1} />
            <text x={ML - 8} y={sy(v) + 4} textAnchor="end" className="num fill-muted-foreground text-[11px]">
              {formatRate(v)}
            </text>
          </g>
        ))}
        {xTicks.map(({ v, label }) => (
          <text key={`x${v}`} x={sx(v)} y={MT + plot + 16} textAnchor="middle" className="num fill-muted-foreground text-[11px]">
            {label}
          </text>
        ))}
        <line x1={ML} x2={ML} y1={sy(0)} y2={sy(1)} className="stroke-foreground/30" strokeWidth={1} />
        <line x1={ML} x2={ML + plot} y1={sy(0)} y2={sy(0)} className="stroke-foreground/30" strokeWidth={1} />
        {scale === "log" && (
          // axis break between the zero band and the log axis
          <g className="stroke-muted-foreground" strokeWidth={1.25} aria-hidden>
            <line x1={ML + ZERO_BAND - 6} y1={sy(0) + 4} x2={ML + ZERO_BAND - 2} y2={sy(0) - 4} />
            <line x1={ML + ZERO_BAND - 2} y1={sy(0) + 4} x2={ML + ZERO_BAND + 2} y2={sy(0) - 4} />
          </g>
        )}
        <path d={chance} fill="none" className="stroke-muted-foreground" strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={ML + plot - 4} y={sy(0.9) + 16} textAnchor="end" className="fill-muted-foreground text-[11px]">
          {t("rocChance")}
        </text>
        <path d={d} fill="none" className="stroke-[#4f8a35] dark:stroke-[#6ba34a]" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {opPt && (
          <g>
            <circle cx={sx(opPt.far)} cy={sy(opPt.tpr)} r={6} className="fill-[#4f8a35] stroke-background dark:fill-[#6ba34a]" strokeWidth={2} />
            <text
              x={sx(opPt.far) + (labelRight ? -10 : 10)}
              y={sy(opPt.tpr) + (opPt.tpr > 0.85 ? 20 : -10)}
              textAnchor={labelRight ? "end" : "start"}
              className="fill-foreground text-[11px] font-medium"
            >
              {t("rocOperating")} {formatNum(tAccept)}
            </text>
          </g>
        )}
        {active !== null && pts[active] && (
          <g aria-hidden>
            <line x1={sx(pts[active].far)} x2={sx(pts[active].far)} y1={sy(0)} y2={sy(1)} className="stroke-foreground/25" strokeWidth={1} />
            <circle cx={sx(pts[active].far)} cy={sy(pts[active].tpr)} r={5} className="fill-background stroke-foreground" strokeWidth={2} />
          </g>
        )}
        <text x={ML + plot / 2} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[12px]">
          {scale === "log" ? t("rocXLog") : t("rocX")}
        </text>
        <text x={12} y={MT + plot / 2} textAnchor="middle" className="fill-muted-foreground text-[12px]" transform={`rotate(-90 12 ${MT + plot / 2})`}>
          {t("rocY")}
        </text>
      </svg>
      <p className="mt-1 min-h-5 text-xs text-foreground/80" aria-live="polite">
        {active !== null && pts[active] ? describe(pts[active]) : ""}
      </p>
    </div>
  );
}
