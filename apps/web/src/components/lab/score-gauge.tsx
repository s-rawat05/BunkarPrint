"use client";

import { useTranslations } from "next-intl";

import { formatInt } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Inliers on a 0 … 2.5 × T_accept scale with the three verdict zones. A score past the end pins the
 * marker to the right edge; the printed number is always the real one.
 */
export function ScoreGauge({ inliers, tAccept, tReject, className }: { inliers: number; tAccept: number; tReject: number; className?: string }) {
  const t = useTranslations("lab.result");
  const max = Math.max(tAccept * 2.5, tReject + 1, 1);
  const pct = (v: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;
  const off = inliers > max;
  const zone = inliers >= tAccept ? "authentic" : inliers < tReject ? "mismatch" : "inconclusive";
  return (
    <div className={cn("w-full", className)}>
      <div role="img" aria-label={t("gaugeLabel", { inliers: formatInt(inliers), reject: formatInt(tReject), accept: formatInt(tAccept) })}>
        <div className="relative h-9" aria-hidden>
          <span
            className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
            style={{ left: off ? "calc(100% - 2px)" : pct(inliers) }}
          >
            <span className="num rounded-md bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background">
              {formatInt(inliers)}
              {off && " →"}
            </span>
            <span className="h-2 w-0.5 bg-foreground" />
          </span>
        </div>
        <div className="relative flex h-3 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden>
          <span className={cn("h-full rounded-l-full bg-danger/30", zone === "mismatch" && "bg-danger/70")} style={{ width: pct(tReject) }} />
          <span
            className={cn("h-full bg-warning/35", zone === "inconclusive" && "bg-warning/80")}
            style={{ width: `calc(${pct(tAccept)} - ${pct(tReject)})` }}
          />
          <span className={cn("h-full flex-1 rounded-r-full bg-leaf/30", zone === "authentic" && "bg-leaf/80")} />
        </div>
        <div className="relative mt-1 h-10 text-[11px] text-muted-foreground" aria-hidden>
          <span className="absolute left-0 top-0">0</span>
          <span className="num absolute top-0 -translate-x-1/2 font-medium text-foreground/80" style={{ left: pct(tReject) }}>
            {formatInt(tReject)}
          </span>
          <span className="num absolute top-0 -translate-x-1/2 font-medium text-foreground/80" style={{ left: pct(tAccept) }}>
            {formatInt(tAccept)}
          </span>
          <span className="num absolute right-0 top-0">{formatInt(max)}</span>
          <span className="absolute left-0 top-5 hidden sm:block">{t("zones.mismatch")}</span>
          <span className="absolute top-5 hidden -translate-x-1/2 whitespace-nowrap sm:block" style={{ left: `calc((${pct(tReject)} + ${pct(tAccept)}) / 2)` }}>
            {t("zones.inconclusive")}
          </span>
          <span className="absolute right-0 top-5 hidden sm:block">{t("zones.authentic")}</span>
        </div>
      </div>
      {off && <p className="text-xs text-muted-foreground">→ {t("offScale")}</p>}
    </div>
  );
}
