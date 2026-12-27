"use client";

import { Check, ImageOff, Loader2, Minus, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { formatInt } from "@/lib/format";
import type { VerifyResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Card } from "./parts";
import { deriveStages, formatMs, revealSchedule, type StageInfo } from "./stages";

export type AnalysisPhase = "preparing" | "uploading" | "revealing";

const HOLD_AFTER_MS = 650; // pause on the finished list before opening the result

function StageIcon({ state }: { state: "pending" | "active" | StageInfo["state"] }) {
  const base = "grid size-7 shrink-0 place-items-center rounded-full";
  if (state === "done")
    return (
      <span className={cn(base, "bg-leaf text-white")}>
        <Check className="size-4" strokeWidth={3} aria-hidden />
      </span>
    );
  if (state === "failed")
    return (
      <span className={cn(base, "bg-danger text-white")}>
        <X className="size-4" strokeWidth={3} aria-hidden />
      </span>
    );
  if (state === "skipped")
    return (
      <span className={cn(base, "border border-dashed border-foreground/30 text-foreground/45")}>
        <Minus className="size-3.5" aria-hidden />
      </span>
    );
  if (state === "active")
    return (
      <span className={cn(base, "border border-leaf/50 text-leaf-deep dark:text-lime")}>
        <Loader2 className="size-4 animate-spin" aria-hidden />
      </span>
    );
  return <span className={cn(base, "border border-foreground/20 bg-white/40 dark:bg-white/5")} aria-hidden />;
}

/**
 * The analysis card on /verify. While the upload is in flight every stage waits; once the response
 * arrives the REAL stages (from `timings_ms`) are revealed one by one, each with its real duration,
 * scaled so the whole sequence takes ~2.4 s. Stages the server never reached are shown as such.
 */
export function AnalysisSequence({
  phase,
  previewUrl,
  resized,
  response,
  onComplete,
}: {
  phase: AnalysisPhase;
  previewUrl: string | null;
  resized: { width: number; height: number } | null;
  response: VerifyResponse | null;
  onComplete?: (res: VerifyResponse) => void;
}) {
  const t = useTranslations("verify.analysis");
  const reduce = useReducedMotion();
  const stages = useMemo(() => (response ? deriveStages(response) : null), [response]);
  const [revealed, setRevealed] = useState(0);
  const [finished, setFinished] = useState(false);
  const completeRef = useRef(onComplete);
  useEffect(() => {
    completeRef.current = onComplete;
  });

  useEffect(() => {
    if (!response || !stages) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = reduce ? stages.map(() => 0) : revealSchedule(stages);
    stages.forEach((_, i) => timers.push(setTimeout(() => setRevealed((r) => Math.max(r, i + 1)), schedule[i])));
    const end = Math.max(0, ...schedule);
    timers.push(setTimeout(() => setFinished(true), end + 40));
    timers.push(setTimeout(() => completeRef.current?.(response), end + (reduce ? 900 : HOLD_AFTER_MS)));
    return () => timers.forEach(clearTimeout);
  }, [response, stages, reduce]);

  const keypoints = response?.keypoints ?? null;
  const label = (s: StageInfo) => {
    if (s.key === "features") return keypoints !== null ? t("stage.features", { count: formatInt(keypoints) }) : t("stage.featuresPending");
    if (s.state === "failed" && (s.key === "tag" || s.key === "quality" || s.key === "signature")) return t(`stage.${s.key}Failed`);
    return t(`stage.${s.key}`);
  };

  const shownStages = stages ?? (["tag", "quality", "features", "match", "signature"] as const).map((key) => ({ key, ms: null, state: "skipped" as const }));
  const lastRevealed = stages && revealed > 0 ? stages[revealed - 1] : null;
  const busy = phase !== "revealing";

  return (
    <Card aria-labelledby="analysis-title" className="overflow-hidden">
      <div className="flex items-center gap-4">
        <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl border border-white/60 bg-black/5 shadow-sm dark:border-white/10">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
            <img src={previewUrl} alt={t("previewAlt")} className="size-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground" title={t("noPreview")}>
              <ImageOff className="size-6" aria-hidden />
              <span className="sr-only">{t("noPreview")}</span>
            </span>
          )}
          {busy && !reduce && (
            <motion.span
              aria-hidden
              className="absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-lime/60 to-transparent"
              initial={{ top: "-30%" }}
              animate={{ top: ["-30%", "100%"] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </div>
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 id="analysis-title" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            {busy && <Loader2 className="size-5 animate-spin text-leaf-deep dark:text-lime" aria-hidden />}
            {phase === "preparing" ? t("preparing") : finished ? t("complete") : t("analysing")}
          </h2>
          {busy && <p className="mt-1 text-sm text-muted-foreground">{t("analysingHint")}</p>}
          {resized && <p className="mt-1 text-[13px] text-muted-foreground">{t("resized", { width: resized.width, height: resized.height })}</p>}
        </div>
      </div>

      <ol className="mt-5 space-y-1.5" aria-label={t("stepsLabel")}>
        {shownStages.map((s, i) => {
          const isRevealed = !!stages && i < revealed;
          const state = isRevealed ? s.state : busy && i === 0 && phase === "uploading" ? "active" : "pending";
          const text = isRevealed ? (s.state === "skipped" ? t(`stagePending.${s.key}`) : label(s)) : t(`stagePending.${s.key}`);
          return (
            <li
              key={s.key}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-2xl px-3 py-2 transition-colors",
                isRevealed && s.state === "done" && "bg-leaf/10",
                isRevealed && s.state === "failed" && "bg-danger/10",
              )}
              data-state={isRevealed ? s.state : "pending"}
              data-testid={`stage-${s.key}`}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={state}
                  initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 520, damping: 26 }}
                >
                  <StageIcon state={state} />
                </motion.span>
              </AnimatePresence>
              <span
                className={cn(
                  "min-w-0 flex-1 text-[15px] leading-snug",
                  !isRevealed && "text-foreground/60",
                  isRevealed && s.state === "skipped" && "text-foreground/50 line-through decoration-foreground/30",
                  isRevealed && s.state !== "skipped" && "font-medium",
                )}
              >
                {text}
              </span>
              <span className="num shrink-0 text-right text-[13px] text-muted-foreground">
                {isRevealed ? (s.ms !== null ? t("ms", { value: formatMs(s.ms) }) : t("notReached")) : busy ? "" : t("pending")}
              </span>
            </li>
          );
        })}
      </ol>
      {stages && <p className="mt-3 text-[12px] text-muted-foreground">{t("realTimes")}</p>}
      <p className="sr-only" aria-live="polite">
        {lastRevealed
          ? lastRevealed.state === "skipped"
            ? `${t(`stagePending.${lastRevealed.key}`)} — ${t("notReached")}`
            : `${label(lastRevealed)} — ${t("ms", { value: formatMs(lastRevealed.ms ?? 0) })}`
          : ""}
      </p>
    </Card>
  );
}
