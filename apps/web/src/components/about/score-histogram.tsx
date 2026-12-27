"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type PointerEvent } from "react";

import { barPath, formatNum, SERIES, useWidth, type SeriesKey } from "@/components/about/chart-utils";
import type { EvalResults } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORDER: SeriesKey[] = ["genuine", "impostor", "same_bolt"];
const ML = 44;
const MR = 14;
const MT = 44;
const ROW_H = 62;
const ROW_LABEL = 24;
const MB = 46;
/** A surface-coloured outline behind SVG text so reference lines never cut through labels. */
const HALO = "stroke-[#f3f7f2] dark:stroke-[#18221c]";
const HALO_PROPS = { paintOrder: "stroke", strokeWidth: 4, strokeLinejoin: "round" } as const;

/**
 * Small multiples: one histogram row per comparison type on a shared x axis (inliers), each row with
 * its own y scale (its tallest bar is labelled), and dashed reference lines at T_reject and T_accept.
 */
export function ScoreHistogram({ histogram, tAccept, tReject }: { histogram: EvalResults["histogram"]; tAccept: number; tReject: number }) {
  const t = useTranslations("about.results.charts");
  const tc = useTranslations("about.results.report.counts");
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const titleId = useId();
  const descId = useId();
  const [hover, setHover] = useState<{ row: number; bin: number } | null>(null);

  const edges = histogram?.bin_edges ?? [];
  const nb = edges.length - 1;
  const rows = ORDER.filter((k) => Array.isArray(histogram?.[k]) && histogram[k].length === nb && histogram[k].some((c) => c > 0));
  if (nb < 1 || rows.length === 0) return null;

  const x0 = edges[0];
  const x1 = edges[nb];
  const W = Math.max(280, width);
  const plotW = W - ML - MR;
  const binPx = plotW / nb;
  // The evaluation's bins widen to the right (0, 1, 4, 8, 15, 25, 40 … 10,000), so every bin gets the
  // same width and values are placed by linear interpolation inside their bin. A linear axis would
  // squeeze all impostor scores (single digits) into an invisible sliver next to genuine scores in the thousands.
  const sx = (v: number) => {
    if (v <= x0) return ML;
    if (v >= x1) return ML + plotW;
    const b = edges.findIndex((e, i) => i < nb && v >= e && v < edges[i + 1]);
    return ML + (b + (v - edges[b]) / (edges[b + 1] - edges[b] || 1)) * binPx;
  };
  const rowTop = (i: number) => MT + i * (ROW_H + ROW_LABEL) + ROW_LABEL;
  const lastBottom = rowTop(rows.length - 1) + ROW_H;
  const H = lastBottom + MB;
  const tickEvery = Math.max(1, Math.ceil((nb + 1) / Math.max(3, Math.floor(plotW / 46))));
  const ticks = edges.filter((_, i) => i % tickEvery === 0); // the last edge only when it falls on the step
  const totals = rows.map((k) => histogram[k].reduce((s, c) => s + c, 0));
  const maxes = rows.map((k) => Math.max(...histogram[k]));
  const name = (k: SeriesKey) => tc(k);

  const gap = binPx > 6 ? 2 : binPx > 3 ? 1 : 0;

  function onMove(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const row = rows.findIndex((_, i) => y >= rowTop(i) - ROW_LABEL / 2 && y <= rowTop(i) + ROW_H);
    const bin = Math.floor(((x - ML) / plotW) * nb);
    setHover(row >= 0 && bin >= 0 && bin < nb ? { row, bin } : null);
  }

  const summary = t("histSummary", {
    rows: rows.map((k, i) => `${name(k)}: n = ${totals[i]}`).join("; "),
    reject: formatNum(tReject),
    accept: formatNum(tAccept),
  });

  // T_reject's label sits left of its line when there is room; otherwise it moves up a line, right of it.
  const rejectRoom = sx(tReject) > 78;
  const thresholds = [
    { v: tReject, label: `T_reject ${formatNum(tReject)}`, anchor: rejectRoom ? ("end" as const) : ("start" as const), dx: rejectRoom ? -5 : 5, dy: rejectRoom ? 0 : -14 },
    { v: tAccept, label: `T_accept ${formatNum(tAccept)}`, anchor: "start" as const, dx: 5, dy: 0 },
  ].filter((th) => th.v >= x0 && th.v <= x1);

  const hv = hover ? { k: rows[hover.row], count: histogram[rows[hover.row]][hover.bin] } : null;

  return (
    <div ref={ref} className="relative w-full">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        className="block max-w-full touch-pan-y select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <title id={titleId}>{t("histTitle")}</title>
        <desc id={descId}>{summary}</desc>

        {rows.map((k, i) => {
          const top = rowTop(i);
          const bottom = top + ROW_H;
          const max = maxes[i] || 1;
          return (
            <g key={k}>
              <line x1={ML} x2={W - MR} y1={top} y2={top} className="stroke-foreground/10" strokeWidth={1} />
              <text x={ML - 6} y={top + 4} textAnchor="end" className="num fill-muted-foreground text-[11px]">
                {formatNum(max)}
              </text>
              <text x={ML - 6} y={bottom} textAnchor="end" className="num fill-muted-foreground text-[11px]">
                0
              </text>
              {histogram[k].map((c, b) => {
                if (c <= 0) return null;
                const bx = ML + b * binPx + gap / 2;
                const bw = Math.max(1, binPx - gap);
                const h = Math.max(1.5, (c / max) * (ROW_H - 4));
                const active = hover?.row === i && hover.bin === b;
                return (
                  <path
                    key={b}
                    d={barPath(bx, bottom - h, bw, h, 3)}
                    className={cn(SERIES[k].fill, hover && !active && "opacity-60", "transition-opacity")}
                  />
                );
              })}
              <line x1={ML} x2={W - MR} y1={bottom} y2={bottom} className="stroke-foreground/30" strokeWidth={1} />
            </g>
          );
        })}

        {thresholds.map((th) => (
          <g key={th.label}>
            <line
              x1={sx(th.v)}
              x2={sx(th.v)}
              y1={MT - 20 + th.dy}
              y2={lastBottom}
              className="stroke-muted-foreground"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={sx(th.v) + th.dx}
              y={MT - 10 + th.dy}
              textAnchor={th.anchor}
              {...HALO_PROPS}
              className={cn("num fill-muted-foreground text-[11px] font-medium", HALO)}
            >
              {th.label}
            </text>
          </g>
        ))}

        {/* Row labels last, with a halo, so the dashed threshold lines pass behind them. */}
        {rows.map((k, i) => (
          <g key={`label-${k}`}>
            <rect x={ML} y={rowTop(i) - ROW_LABEL + 6} width={10} height={10} rx={2} className={SERIES[k].fill} />
            <text x={ML + 16} y={rowTop(i) - ROW_LABEL + 15} {...HALO_PROPS} className={cn("fill-foreground text-[12px] font-medium", HALO)}>
              {t("histRow", { name: name(k), n: formatNum(totals[i]) })}
            </text>
          </g>
        ))}

        {ticks.map((v) => (
          <text key={v} x={sx(v)} y={lastBottom + 16} textAnchor="middle" className="num fill-muted-foreground text-[11px]">
            {formatNum(v)}
          </text>
        ))}
        <text x={ML + plotW / 2} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[12px]">
          {t("histAxis")}
        </text>
      </svg>

      {hover && hv && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-foreground px-2.5 py-1.5 text-xs text-background shadow-lg"
          style={{
            left: Math.min(Math.max(ML + (hover.bin + 0.5) * binPx, 90), W - 90),
            top: rowTop(hover.row) - 4,
          }}
          aria-hidden
        >
          <span className="block font-semibold">{name(hv.k)}</span>
          <span className="opacity-85">
            {t("histTooltip", {
              count: formatNum(hv.count),
              n: formatNum(totals[hover.row]),
              lo: formatNum(edges[hover.bin]),
              hi: formatNum(edges[hover.bin + 1]),
            })}
          </span>
        </div>
      )}
    </div>
  );
}
