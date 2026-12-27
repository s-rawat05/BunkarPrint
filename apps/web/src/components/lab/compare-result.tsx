"use client";

import { ExternalLink, Info, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { QualityList } from "@/components/lab/quality-list";
import { ScoreGauge } from "@/components/lab/score-gauge";
import { VerdictPill } from "@/components/lab/verdict-pill";
import { formatInt, formatPct } from "@/lib/format";
import type { LabCompareResult, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

const EXPLAINED = new Set(["authentic", "mismatch", "inconclusive", "bad_capture"]);

function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("num text-sm", strong ? "font-semibold text-foreground" : "font-medium")}>{value}</dd>
    </div>
  );
}

/** Everything the lab knows about one comparison: verdict, score vs thresholds, funnel, warnings, picture. */
export function CompareResult({ result, labelA, labelB, className }: { result: LabCompareResult; labelA?: string; labelB?: string; className?: string }) {
  const t = useTranslations("lab.result");
  const verdict = result.verdict as Verdict;
  const th = result.thresholds;
  const m = result.match;
  const scored = verdict !== "bad_capture" && typeof result.inliers === "number";
  const inliers = result.inliers ?? 0;
  const a = labelA ?? "A";
  const b = labelB ?? "B";
  const sameQr = verdict === "mismatch" && result.piece_id_a && result.piece_id_a === result.piece_id_b;

  return (
    <div className={cn("space-y-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <VerdictPill verdict={verdict} size="lg" className="self-start sm:self-center" />
        {scored && (
          <p className="flex items-baseline gap-1.5">
            <span className="text-5xl font-semibold tracking-tight">{formatInt(inliers)}</span>
            <span className="text-base text-muted-foreground">{t("inliers")}</span>
          </p>
        )}
      </div>

      {EXPLAINED.has(verdict) && (
        <p className="max-w-prose text-[15px] text-foreground/85">
          {t(`explain.${verdict as "authentic"}`, { inliers: formatInt(inliers), accept: formatInt(th?.T_accept), reject: formatInt(th?.T_reject) })}
        </p>
      )}

      {sameQr && (
        <p className="flex items-start gap-2 rounded-2xl border border-danger/30 bg-danger/8 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#a3242a] dark:text-[#ff9a9d]" aria-hidden />
          {t("sameQr", { id: result.piece_id_a ?? "" })}
        </p>
      )}

      {!scored && result.reasons.length > 0 && (
        <div className="rounded-2xl border border-hairline bg-white/40 p-4 dark:bg-white/[0.03]">
          <p className="text-sm font-semibold">{t("reasons")}</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
            {result.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">{t("reasonsNote")}</p>
        </div>
      )}

      {scored && th && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-4">
            <ScoreGauge inliers={inliers} tAccept={th.T_accept} tReject={th.T_reject} />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-sm font-medium">{t("strength")}</span>
              <span className="text-2xl font-semibold">{result.strength_pct === null || result.strength_pct === undefined ? "—" : `${result.strength_pct}%`}</span>
              <span className="text-xs text-muted-foreground">{t("strengthHint")}</span>
            </div>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              {th.source === "default" ? t("thresholdsDefault") : t("thresholdsSource", { source: th.source })}
            </p>
            {(result.piece_id_a !== undefined || result.piece_id_b !== undefined) && (
              <p className="text-xs text-muted-foreground">
                {t("qrIds", { a: result.piece_id_a ?? t("noQr"), b: result.piece_id_b ?? t("noQr") })}
              </p>
            )}
          </div>
          {m && (
            <div>
              <p className="mb-1 text-sm font-semibold">{t("stats.title")}</p>
              <dl>
                <Stat label={t("stats.ratio")} value={formatInt(m.ratio_test_matches)} />
                <Stat label={t("stats.gate")} value={formatInt(m.after_displacement_gate)} />
                <Stat label={t("stats.inliers")} value={formatInt(m.inliers)} strong />
                <Stat label={t("stats.outliers")} value={formatInt(m.outliers)} />
                <Stat label={t("stats.inlierRatio")} value={formatPct(m.inlier_ratio, 1)} />
                <Stat label={t("stats.kpA")} value={formatInt(m.keypoints_query)} />
                <Stat label={t("stats.kpB")} value={formatInt(m.keypoints_reference)} />
              </dl>
            </div>
          )}
        </div>
      )}

      {scored && result.reasons.length > 0 && (
        <div className="rounded-2xl border border-warning/45 bg-warning/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert className="size-4 text-[#7a4f00] dark:text-warning" aria-hidden />
            {t("warnings")}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
            {result.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("warningsNote")} {t("reasonsNote")}
          </p>
        </div>
      )}

      {result.viz_url && (
        <figure className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold">{t("vizTitle")}</p>
            <a
              href={result.viz_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded text-xs font-medium text-[#3b6b27] underline-offset-4 hover:underline dark:text-lime"
            >
              {t("openFull")} <ExternalLink className="size-3" aria-hidden />
            </a>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from the API, size unknown */}
          <img
            src={result.viz_url}
            alt={t("vizAlt", { inliers: formatInt(inliers) })}
            className="w-full rounded-2xl border border-hairline bg-white"
            loading="lazy"
          />
          <figcaption className="text-xs text-muted-foreground">{t("vizCaption")}</figcaption>
        </figure>
      )}

      {(result.quality_a || result.quality_b) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {result.quality_a && <QualityList report={result.quality_a} title={t("qualityOf", { photo: a })} />}
          {result.quality_b && <QualityList report={result.quality_b} title={t("qualityOf", { photo: b })} />}
        </div>
      )}
    </div>
  );
}
