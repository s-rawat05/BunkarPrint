"use client";

import { ChevronsRight, Microscope } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";

import { formatInt } from "@/lib/format";
import type { MatchSummary, Thresholds } from "@/lib/types";
import { cn } from "@/lib/utils";

import { BigNumber, Card } from "./parts";

/** Gauge scale: show the decision band generously; anything beyond is "off the scale". */
export function gaugeMax(t: Thresholds): number {
  return Math.max(t.T_accept * 2, t.T_reject * 3, 10);
}

/**
 * Inliers against the two decision thresholds. Three status zones (mismatch / inconclusive /
 * authentic) carry names, not just colour; thresholds are dashed reference ticks with name + number.
 */
export function InlierGauge({ inliers, thresholds }: { inliers: number; thresholds: Thresholds }) {
  const t = useTranslations("verify.result");
  const tv = useTranslations("common.verdict");
  const reduce = useReducedMotion();
  const max = gaugeMax(thresholds);
  const pct = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));
  const rejectAt = pct(thresholds.T_reject);
  const acceptAt = pct(thresholds.T_accept);
  const valueAt = pct(inliers);
  const off = inliers > max;
  const flagAt = off ? 100 : valueAt;
  // keep the value flag inside the card at either end of the track
  const flagAnchor = flagAt > 88 ? "-translate-x-full" : flagAt < 12 ? "translate-x-0" : "-translate-x-1/2";
  const zones = [
    { from: 0, to: rejectAt, name: tv("mismatch"), cls: "bg-danger/30 dark:bg-danger/40" },
    { from: rejectAt, to: acceptAt, name: tv("inconclusive"), cls: "bg-warning/35 dark:bg-warning/40" },
    { from: acceptAt, to: 100, name: tv("authentic"), cls: "bg-leaf/35 dark:bg-leaf/45" },
  ];

  return (
    <div
      role="img"
      aria-label={t("gaugeLabel", { inliers: formatInt(inliers), reject: formatInt(thresholds.T_reject), accept: formatInt(thresholds.T_accept) })}
      className="select-none"
    >
      {/* value flag */}
      <div className="relative h-8">
        <motion.div
          className={cn("absolute bottom-0 flex flex-col items-center", flagAnchor)}
          initial={reduce ? false : { left: "0%" }}
          animate={{ left: `${flagAt}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          aria-hidden
        >
          <span className="num flex items-center gap-0.5 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[12px] font-semibold text-background">
            {formatInt(inliers)}
            {off && <ChevronsRight className="size-3" />}
          </span>
        </motion.div>
      </div>
      {/* track */}
      <div className="relative mt-1 h-3">
        <div className="absolute inset-0 flex gap-[2px]">
          {zones.map((z) => (
            <div key={z.name} className={cn("h-full first:rounded-l-full last:rounded-r-full", z.cls)} style={{ width: `${z.to - z.from}%` }} />
          ))}
        </div>
        {[rejectAt, acceptAt].map((at, i) => (
          <div key={i} className="absolute -top-1.5 h-6 border-l-[1.5px] border-dashed border-foreground/55" style={{ left: `${at}%` }} aria-hidden />
        ))}
        <motion.div
          className="absolute -top-2 h-7 w-[3px] -translate-x-1/2 rounded-full bg-ink ring-2 ring-white/80 dark:ring-black/40"
          initial={reduce ? false : { left: "0%" }}
          animate={{ left: `${flagAt}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          aria-hidden
        />
      </div>
      {/* threshold labels */}
      <div className="relative mt-2 h-9 text-[11px] leading-tight text-muted-foreground" aria-hidden>
        <span className="num absolute -translate-x-1/2 text-center" style={{ left: `${rejectAt}%` }}>
          <span className="block font-semibold text-foreground/80">{formatInt(thresholds.T_reject)}</span>T_reject
        </span>
        <span className="num absolute -translate-x-1/2 text-center" style={{ left: `${acceptAt}%` }}>
          <span className="block font-semibold text-foreground/80">{formatInt(thresholds.T_accept)}</span>T_accept
        </span>
      </div>
      {/* zone names */}
      <div className="mt-1 flex gap-[2px] text-[12px] font-medium leading-tight text-foreground/75" aria-hidden>
        {zones.map((z) => (
          <span key={z.name} className="min-w-0 px-0.5 text-center" style={{ width: `${z.to - z.from}%` }}>
            {z.name}
          </span>
        ))}
      </div>
      {off && <p className="mt-2 text-right text-[12px] text-muted-foreground">{t("offScale")}</p>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/55 px-4 py-3 dark:bg-white/5">
      <dt className="text-[13px] leading-snug text-muted-foreground">{label}</dt>
      <dd className="num mt-1 text-xl font-semibold">{value}</dd>
    </div>
  );
}

/** "See why": the side-by-side match picture, the inlier gauge, the counts and the FFT. */
export function MatchPanel({
  match,
  inliers,
  thresholds,
  vizUrl,
  fftUrl,
}: {
  match: MatchSummary | null;
  inliers: number | null;
  thresholds: Thresholds;
  vizUrl: string | null;
  fftUrl: string | null;
}) {
  const t = useTranslations("verify.result");
  const tu = useTranslations("common.units");
  const n = inliers ?? match?.inliers ?? null;

  return (
    <Card aria-labelledby="seewhy-title">
      <h2 id="seewhy-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Microscope className="size-5 text-leaf-deep dark:text-lime" aria-hidden /> {t("seeWhy")}
      </h2>
      <p className="mt-1 text-sm leading-snug text-muted-foreground">{t("seeWhyBody")}</p>

      {vizUrl && (
        <figure className="mt-4">
          <a href={vizUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-black/10 bg-black/5 dark:border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed API URL with an expiry */}
            <img src={vizUrl} alt={t("vizAlt")} className="h-auto w-full" width={976} height={524} loading="lazy" />
          </a>
          <figcaption className="mt-2 text-[13px] leading-snug text-muted-foreground">{t("vizCaption")}</figcaption>
        </figure>
      )}

      {n !== null && (
        <div className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-[13px] text-muted-foreground">{t("inliersLabel")}</p>
              <BigNumber value={formatInt(n)} unit={tu("inliers")} className="mt-1" />
            </div>
            {typeof match?.strength_pct === "number" && (
              <div className="text-right">
                <p className="text-[13px] text-muted-foreground">{t("strength")}</p>
                <p className="num mt-1 text-[28px] font-semibold leading-none">{match.strength_pct}%</p>
              </div>
            )}
          </div>
          <div className="mt-4">
            <InlierGauge inliers={n} thresholds={thresholds} />
          </div>
          {typeof match?.strength_pct === "number" && <p className="mt-3 text-[13px] leading-snug text-muted-foreground">{t("strengthHint")}</p>}
        </div>
      )}

      {match && (
        <dl className="mt-5 grid grid-cols-2 gap-2.5">
          <Stat label={t("outliers")} value={formatInt(match.outliers)} />
          <Stat label={t("candidates")} value={formatInt(match.ratio_test_matches)} />
          <Stat label={t("keypointsQuery")} value={formatInt(match.keypoints_query)} />
          <Stat label={t("keypointsRef")} value={formatInt(match.keypoints_reference)} />
          {typeof match.references === "number" && <Stat label={t("references")} value={formatInt(match.references)} />}
        </dl>
      )}

      <div className="mt-4 rounded-2xl border border-black/5 bg-white/40 px-4 py-3 text-[13px] leading-snug text-foreground/75 dark:border-white/8 dark:bg-white/5">
        <p>{t("thresholds", { reject: formatInt(thresholds.T_reject), accept: formatInt(thresholds.T_accept), source: thresholds.source })}</p>
        {thresholds.source === "default" && <p className="mt-1 text-muted-foreground">{t("thresholdsDefault")}</p>}
      </div>

      {fftUrl && (
        <figure className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed API URL with an expiry */}
          <img src={fftUrl} alt={t("fftAlt")} width={480} height={480} loading="lazy" className="size-40 shrink-0 rounded-2xl border border-black/10 object-cover dark:border-white/10" />
          <figcaption className="min-w-0">
            <p className="font-semibold">{t("fftTitle")}</p>
            <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t("fftCaption")}</p>
          </figcaption>
        </figure>
      )}
    </Card>
  );
}
