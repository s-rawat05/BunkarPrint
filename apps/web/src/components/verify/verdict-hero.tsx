"use client";

import { Camera, CameraOff, Check, FileQuestion, Maximize, ScanSearch, ShieldCheck, ShieldX, Smartphone, X, Zap } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";

import type { QualityReport, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

import { LIME_BTN, ReasonList } from "./parts";

export type VerdictTone = "good" | "danger" | "warning" | "neutral" | "retake";

export const VERDICT_TONE: Record<Verdict, VerdictTone> = {
  authentic: "good",
  mismatch: "danger",
  inconclusive: "warning",
  no_record: "neutral",
  bad_capture: "retake",
};

const TONE: Record<VerdictTone, { title: string; disc: string; wash: string; Icon: ComponentType<{ className?: string }> }> = {
  good: {
    title: "text-leaf-deep dark:text-lime",
    disc: "bg-leaf text-white shadow-[0_10px_30px_-8px_rgb(107_163_74/0.8)]",
    wash: "from-leaf/30 via-leaf/8",
    Icon: ShieldCheck,
  },
  danger: {
    title: "text-[#b4232a] dark:text-[#ff8589]",
    disc: "bg-danger text-white shadow-[0_10px_30px_-8px_rgb(229_72_77/0.8)]",
    wash: "from-danger/28 via-danger/8",
    Icon: ShieldX,
  },
  warning: {
    title: "text-amber-700 dark:text-warning",
    disc: "bg-warning text-ink shadow-[0_10px_30px_-8px_rgb(245_165_36/0.8)]",
    wash: "from-warning/30 via-warning/8",
    Icon: ScanSearch,
  },
  neutral: {
    title: "text-foreground/80",
    disc: "bg-foreground/15 text-foreground/75",
    wash: "from-foreground/12 via-foreground/4",
    Icon: FileQuestion,
  },
  retake: {
    title: "text-foreground/85",
    disc: "bg-warning/25 text-amber-800 dark:text-warning",
    wash: "from-warning/18 via-foreground/4",
    Icon: CameraOff,
  },
};

const TIPS = [
  { key: "frame", Icon: Maximize },
  { key: "flash", Icon: Zap },
  { key: "flat", Icon: Smartphone },
] as const;

const CHECK_ORDER = ["pixel_density", "perspective", "sharpness", "glare", "darkness"];

/** The big verdict at the top of /result/[id]. Title, tone and subtitle depend only on `verdict`. */
export function VerdictHero({
  verdict,
  reasons,
  pieceId,
  quality,
  retakeHref = "/verify",
  className,
}: {
  verdict: Verdict;
  reasons: string[];
  pieceId?: string | null;
  quality?: QualityReport | null;
  retakeHref?: string;
  className?: string;
}) {
  const t = useTranslations("verify");
  const tv = useTranslations("common.verdict");
  const reduce = useReducedMotion();
  const tone = VERDICT_TONE[verdict];
  const style = TONE[tone];
  const retake = verdict === "inconclusive" || verdict === "bad_capture";
  const checks = quality?.checks
    ? [...quality.checks].sort((a, b) => CHECK_ORDER.indexOf(a.name) - CHECK_ORDER.indexOf(b.name))
    : [];

  return (
    <motion.section
      className={cn("glass-panel relative overflow-hidden p-6 sm:p-8", className)}
      data-testid="verdict-hero"
      data-verdict={verdict}
      data-tone={tone}
      aria-labelledby="verdict-title"
      initial={reduce ? false : { opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b to-transparent", style.wash)} aria-hidden />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-foreground/70">{t("result.eyebrow")}</p>
          {pieceId && (
            <span className="rounded-full bg-white/70 px-2.5 py-1 text-[13px] font-medium dark:bg-white/10">
              {t("result.pieceChip")} <span className="font-mono font-semibold">{pieceId}</span>
            </span>
          )}
        </div>

        <div role="status" aria-live="polite" aria-atomic="true" className="mt-5 flex flex-col items-start gap-4 sm:flex-row">
          <motion.span
            className={cn("grid size-14 shrink-0 place-items-center rounded-2xl sm:size-16", style.disc)}
            initial={reduce ? false : { scale: 0.4, rotate: -12, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.12 }}
            aria-hidden
          >
            <style.Icon className="size-7 sm:size-8" />
          </motion.span>
          <div className="min-w-0 flex-1">
            <h1 id="verdict-title" className={cn("text-[44px] font-semibold leading-[0.95] tracking-tight sm:text-[56px] [:lang(hi)_&]:leading-[1.25] [:lang(hi)_&]:tracking-normal", style.title)}>
              {tv(verdict)}
            </h1>
            <p className="mt-3 text-[17px] font-medium leading-snug text-foreground/85" data-testid="verdict-subtitle">
              {t(`result.subtitle.${verdict}`)}
            </p>
          </div>
        </div>

        {reasons.length > 0 && (
          <div className="mt-5">
            <h2 className="sr-only">{t("result.reasonsTitle")}</h2>
            <ReasonList reasons={reasons} />
          </div>
        )}

        {retake && checks.length > 0 && (
          <div className="mt-5">
            <h2 className="mb-2 text-sm font-semibold">{t("result.checksTitle")}</h2>
            <ul className="flex flex-wrap gap-2">
              {checks.map((c) => (
                <li
                  key={c.name}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium",
                    c.passed ? "border-leaf/30 bg-leaf/10 text-[#3a6b25] dark:text-lime" : "border-danger/35 bg-danger/10 text-[#b4232a] dark:text-[#ff8589]",
                  )}
                >
                  {c.passed ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                  {t.has(`result.check.${c.name}`) ? t(`result.check.${c.name}`) : c.name}
                  <span className="sr-only">: {c.passed ? t("result.checkPassed") : t("result.checkFailed")}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {verdict === "inconclusive" && (
          <div className="mt-5">
            <h2 className="mb-2 text-sm font-semibold">{t("result.tipsTitle")}</h2>
            <ul className="space-y-2">
              {TIPS.map(({ key, Icon }) => (
                <li key={key} className="flex items-center gap-2.5 text-[15px]">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/70 dark:bg-white/10">
                    <Icon className="size-4 text-amber-700 dark:text-warning" aria-hidden />
                  </span>
                  {t(`capture.tips.${key}.title`)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {retake && (
          <Link href={retakeHref} className={cn(LIME_BTN, "mt-6 w-full")}>
            <Camera className="size-5" aria-hidden /> {t("result.retake")}
          </Link>
        )}
      </div>
    </motion.section>
  );
}
