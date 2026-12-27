"use client";

import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Camera,
  Crop,
  Fingerprint,
  Gauge,
  GitCompareArrows,
  Radar,
  ScanQrCode,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment } from "react";

import { Section, GREEN_TEXT } from "@/components/about/section";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    key: "capture",
    steps: [
      { key: "photo", icon: Camera },
      { key: "tag", icon: ScanQrCode },
      { key: "rectify", icon: Crop },
      { key: "quality", icon: Gauge },
    ],
  },
  {
    key: "fingerprint",
    steps: [
      { key: "preprocess", icon: SlidersHorizontal },
      { key: "features", icon: Fingerprint },
    ],
  },
  {
    key: "decide",
    steps: [
      { key: "match", icon: GitCompareArrows },
      { key: "verdict", icon: BadgeCheck },
    ],
  },
  {
    key: "trust",
    steps: [
      { key: "certificate", icon: ShieldCheck },
      { key: "radar", icon: Radar },
    ],
  },
] as const;

/** Number of the first step in each stage (steps are numbered 1–10 across stages). */
const STARTS = STAGES.map((_, i) => STAGES.slice(0, i).reduce((sum, st) => sum + st.steps.length, 0));

/**
 * The verification pipeline as an ordered list (so screen readers get the sequence), drawn as four
 * stage lanes left-to-right on wide screens and stacked top-to-bottom on phones.
 */
export function PipelineDiagram() {
  const t = useTranslations("about.pipeline");
  const tc = useTranslations("common.signature");
  return (
    <Section id="pipeline" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
      <div role="group" aria-label={t("ariaLabel")} className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-stretch">
        {STAGES.map((stage, si) => (
          <Fragment key={stage.key}>
            {si > 0 && (
              <div className="flex items-center justify-center text-muted-foreground" aria-hidden>
                <ArrowDown className="size-5 lg:hidden" />
                <ArrowRight className="hidden size-5 lg:block" />
              </div>
            )}
            <div className={cn("glass flex flex-1 flex-col rounded-3xl p-3", stage.key === "trust" && "border-zari/40")}>
              <p className="px-2 pb-2 pt-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <span className="num">{si + 1}</span> · {t(`stages.${stage.key}`)}
              </p>
              <ol start={STARTS[si] + 1} className="flex flex-1 flex-col gap-5">
                {stage.steps.map((step, i) => {
                  const n = STARTS[si] + i + 1;
                  const Icon = step.icon;
                  return (
                    <li key={step.key} className="relative flex gap-3 rounded-2xl bg-white/60 p-3 dark:bg-white/[0.05]">
                      {i > 0 && <ArrowDown aria-hidden className="absolute -top-[18px] left-1/2 size-3.5 -translate-x-1/2 text-foreground/30" />}
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-xl",
                            stage.key === "trust" ? "bg-zari/15 text-[#7a5d00] dark:text-[#f0d77a]" : cn("bg-leaf/15", GREEN_TEXT),
                          )}
                        >
                          <Icon className="size-[18px]" aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold leading-tight">
                            <span className="num mr-1.5 text-muted-foreground">{n}</span>
                            {t(`steps.${step.key}.title`)}
                          </span>
                          <span className="mt-1 block text-[13px] leading-snug text-foreground/75">{t(`steps.${step.key}.detail`)}</span>
                        </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Fragment>
        ))}
      </div>
      <p className="mt-5 flex items-start gap-2 text-sm text-foreground/80">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#7a5d00] dark:text-[#f0d77a]" aria-hidden />
        {tc("explain")}
      </p>
    </Section>
  );
}
