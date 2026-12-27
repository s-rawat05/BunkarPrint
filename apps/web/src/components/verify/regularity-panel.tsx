"use client";

import { AudioWaveform } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";

import { ExperimentalBadge } from "@/components/bp/badges";
import type { Regularity } from "@/lib/types";

import { Card } from "./parts";

const dec = (n: number | null | undefined, digits = 3) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/**
 * EXPERIMENTAL weave-regularity score. Always carries the experimental badge; a hand/machine label
 * is shown only when the server says the calibration was validated on real cloth.
 */
export function RegularityPanel({ regularity }: { regularity: Regularity }) {
  const t = useTranslations("verify.result");
  const reduce = useReducedMotion();
  const idx = Math.min(100, Math.max(0, regularity.regularity_index));
  const showLabel = regularity.validated === true && !!regularity.label;
  const warp = regularity.thread_period_px?.warp ?? null;
  const weft = regularity.thread_period_px?.weft ?? null;

  return (
    <Card aria-labelledby="regularity-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="regularity-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <AudioWaveform className="size-5 text-violet-700 dark:text-violet-300" aria-hidden /> {t("regularityTitle")}
        </h2>
        <ExperimentalBadge />
      </div>
      <p className="mt-2 text-sm leading-snug text-muted-foreground">{t("regularityBody")}</p>

      <div className="mt-5">
        <p className="text-[13px] text-muted-foreground">{t("regularityIndex")}</p>
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="num text-[44px] font-semibold leading-none tracking-tight">{dec(regularity.regularity_index, 1)}</span>
          <span className="text-base font-medium text-muted-foreground">/ 100</span>
        </p>
        <div
          className="relative mt-4 h-3 rounded-full bg-gradient-to-r from-violet-200/80 to-violet-500/80 dark:from-violet-300/25 dark:to-violet-400/70"
          role="img"
          aria-label={`${t("regularityIndex")}: ${dec(regularity.regularity_index, 1)} / 100`}
        >
          <motion.span
            className="absolute -top-2 h-7 w-[3px] -translate-x-1/2 rounded-full bg-ink ring-2 ring-white/80 dark:ring-black/40"
            initial={reduce ? false : { left: "0%" }}
            animate={{ left: `${idx}%` }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            aria-hidden
          />
        </div>
        <div className="mt-2 flex justify-between text-[12px] text-muted-foreground" aria-hidden>
          <span>0 · {t("lessRegular")}</span>
          <span>{t("moreRegular")} · 100</span>
        </div>
      </div>

      {showLabel && regularity.label && (
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-100/80 px-3 py-1.5 text-sm font-medium text-violet-900 dark:bg-violet-400/15 dark:text-violet-100">
          {t("labelTitle")}: {t(`label.${regularity.label}`)}
        </p>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
        <div>
          <dt className="text-[13px] text-muted-foreground">{t("spectralConcentration")}</dt>
          <dd className="num font-medium">{dec(regularity.spectral_concentration, 4)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted-foreground">{t("peakFwhm")}</dt>
          <dd className="num font-medium">
            {dec(regularity.peak_fwhm_bins)} {regularity.peak_fwhm_bins !== null && <span className="text-muted-foreground">{t("bins")}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted-foreground">{t("periodCv")}</dt>
          <dd className="num font-medium">{dec(regularity.period_cv, 4)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted-foreground">{t("threadPeriod")}</dt>
          <dd className="num font-medium">
            {dec(warp, 2)} / {dec(weft, 2)} {(warp !== null || weft !== null) && <span className="text-muted-foreground">{t("px")}</span>}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
