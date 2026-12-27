"use client";

import { Camera, ClipboardList, RotateCcw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { EvalReport } from "@/components/about/eval-report";
import { Section, GREEN_TEXT } from "@/components/about/section";
import { REAL_RESULTS_URL, SYNTHETIC_RESULTS_URL, useEvalFile, type EvalState } from "@/components/about/use-eval";
import { SyntheticBadge } from "@/components/bp/badges";
import { cn } from "@/lib/utils";

const code = (chunks: ReactNode) => <code className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[0.9em]">{chunks}</code>;

function RealBadge() {
  const t = useTranslations("about.results.real");
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-leaf/40 bg-leaf/10 px-2.5 py-1 text-[12px] font-medium leading-none text-[#2e5e1f] dark:text-lime">
      <Camera className="size-3" aria-hidden />
      {t("badge")}
    </span>
  );
}

function NotMeasuredBadge() {
  const t = useTranslations("common.badges");
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-black/15 bg-white/70 px-2.5 py-1 text-[12px] font-medium leading-none text-foreground/80 dark:border-white/15 dark:bg-white/10">
      {t("notMeasured")}
    </span>
  );
}

function Loading() {
  const t = useTranslations("about.results");
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t("loading")}</span>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-28 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("about.results");
  const tc = useTranslations("common.actions");
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/8 p-4 text-sm">
      <TriangleAlert className="size-4 text-[#a3242a] dark:text-[#ff9a9d]" aria-hidden />
      <span className="flex-1">{t("loadError")}</span>
      <button type="button" onClick={onRetry} className="glass inline-flex h-10 items-center gap-1.5 rounded-full px-4 font-medium">
        <RotateCcw className="size-4" aria-hidden /> {tc("retry")}
      </button>
    </div>
  );
}

function NotMeasured() {
  const t = useTranslations("about.results.real");
  const tb = useTranslations("common.badges");
  return (
    <div className="hatch rounded-3xl border border-foreground/15 p-1">
      <div className="glass-strong rounded-[1.35rem] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-3">
          <h4 className="text-2xl font-semibold tracking-tight">
            {t("missingTitle")}: <span className="text-muted-foreground">{tb("notMeasured")}</span>
          </h4>
        </div>
        <p className="mt-2 max-w-2xl text-[15px] text-foreground/85">{t("missingBody")}</p>
        <div className="mt-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ClipboardList className={cn("size-4", GREEN_TEXT)} aria-hidden />
            {t("planTitle")}
          </p>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {(["swatches", "photos", "light", "thresholds"] as const).map((k, i) => (
              <li key={k} className="flex gap-3 rounded-2xl bg-white/50 p-3 text-sm dark:bg-white/[0.04]">
                <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold text-background">{i + 1}</span>
                <span>{t(`plan.${k}`)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-foreground/80">{t.rich("guide", { code })}</p>
        </div>
      </div>
    </div>
  );
}

export function RealResults({ state, onRetry }: { state: EvalState; onRetry: () => void }) {
  const t = useTranslations("about.results.real");
  const synthetic = state.status === "ok" && state.data.kind === "synthetic";
  return (
    <section aria-labelledby="results-real" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="results-real" className="text-xl font-semibold tracking-tight">
          {t("title")}
        </h3>
        {state.status === "ok" ? synthetic ? <SyntheticBadge /> : <RealBadge /> : state.status === "missing" ? <NotMeasuredBadge /> : null}
      </div>
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <LoadError onRetry={onRetry} />}
      {state.status === "missing" && <NotMeasured />}
      {state.status === "ok" && <EvalReport data={state.data} />}
    </section>
  );
}

export function SyntheticResults({ state, onRetry }: { state: EvalState; onRetry: () => void }) {
  const t = useTranslations("about.results.synthetic");
  return (
    <section aria-labelledby="results-synthetic" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="results-synthetic" className="text-xl font-semibold tracking-tight">
          {t("title")}
        </h3>
        <SyntheticBadge />
      </div>
      <p className="flex items-start gap-2 rounded-2xl border border-sky-300/70 bg-sky-50/80 p-3 text-sm text-sky-950 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-100">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("warning")}
      </p>
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <LoadError onRetry={onRetry} />}
      {state.status === "missing" && <p className="rounded-2xl bg-white/40 p-4 text-sm text-foreground/80 dark:bg-white/[0.04]">{t.rich("missing", { code })}</p>}
      {state.status === "ok" && <EvalReport data={state.data} />}
    </section>
  );
}

export function ResultsSection() {
  const t = useTranslations("about.results");
  const real = useEvalFile(REAL_RESULTS_URL);
  const synthetic = useEvalFile(SYNTHETIC_RESULTS_URL);
  return (
    <Section id="results" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
      <div className="space-y-12">
        <RealResults state={real} onRetry={real.retry} />
        <div className="h-px bg-foreground/10" />
        <SyntheticResults state={synthetic} onRetry={synthetic.retry} />
      </div>
    </Section>
  );
}
