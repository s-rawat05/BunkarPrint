"use client";

import { CheckCircle2, Copy, Layers, Loader2, Shuffle, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { SyntheticBadge } from "@/components/bp/badges";
import { CompareResult } from "@/components/lab/compare-result";
import { LabError } from "@/components/lab/lab-error";
import { VerdictPill } from "@/components/lab/verdict-pill";
import { useElapsed, useLabRequest } from "@/components/lab/use-lab-request";
import { api } from "@/lib/api";
import type { SyntheticPairResult, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

type Kind = SyntheticPairResult["kind"];

const KINDS: { kind: Kind; icon: typeof Copy; expected: Verdict }[] = [
  { kind: "genuine", icon: Copy, expected: "authentic" },
  { kind: "impostor", icon: Shuffle, expected: "mismatch" },
  { kind: "same_design", icon: Layers, expected: "mismatch" },
];

function Progress({ seconds }: { seconds: number }) {
  const t = useTranslations("lab.synthetic");
  // Indeterminate: we don't know server-side progress, so we show elapsed time instead of a fake percentage.
  return (
    <div role="status" className="glass rounded-3xl p-5">
      <div className="flex items-center gap-3">
        <Loader2 className="size-5 animate-spin text-leaf-deep dark:text-lime" aria-hidden />
        <p className="flex-1 font-medium">{t("generating")}</p>
        <span className="num text-sm text-muted-foreground" aria-hidden>
          {t("elapsed", { seconds: seconds.toFixed(1) })}
        </span>
      </div>
      <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-leaf/15" aria-hidden>
        <div className="absolute inset-y-0 w-1/3 animate-[bp-indeterminate_1.4s_ease-in-out_infinite] rounded-full bg-leaf motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-50" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("generatingHint")}</p>
      <style>{`@keyframes bp-indeterminate { 0% { left: -33%; } 100% { left: 100%; } }`}</style>
    </div>
  );
}

function SyntheticResultView({ data }: { data: SyntheticPairResult }) {
  const t = useTranslations("lab.synthetic");
  const actual = data.result.verdict as Verdict;
  const ok = actual === data.expected;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <SyntheticBadge />
        <span className="text-xs text-muted-foreground">{t("seed", { seed: data.seed })}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ["A", data.image_a_url, t("captureA")],
            ["B", data.image_b_url, t("captureB")],
          ] as const
        ).map(([which, url, title]) => (
          <figure key={which} className="space-y-2">
            <figcaption className="flex items-center justify-between gap-2 text-sm font-semibold">
              {title}
              <SyntheticBadge className="text-[11px]" />
            </figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from the API */}
            <img
              src={url}
              alt={t("imageAlt", { which, seed: data.seed })}
              className="aspect-[3/4] w-full rounded-2xl border border-hairline bg-black/5 object-contain dark:bg-white/5"
            />
          </figure>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("notEvidence")}</p>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-hairline bg-white/45 p-4 dark:bg-white/[0.03]">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t("expected")}</span>
          <VerdictPill verdict={data.expected} size="sm" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t("actual")}</span>
          <VerdictPill verdict={actual} size="sm" />
        </div>
        <p className={cn("flex items-center gap-1.5 text-sm font-semibold", ok ? "text-[#2e5e1f] dark:text-lime" : "text-[#a3242a] dark:text-[#ff9a9d]")}>
          {ok ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}
          {ok ? t("asExpected") : t("notExpected")}
        </p>
      </div>

      <CompareResult result={data.result} labelA={t("captureA")} labelB={t("captureB")} />
    </div>
  );
}

export function SyntheticTool() {
  const t = useTranslations("lab.synthetic");
  const tv = useTranslations("common.verdict");
  const req = useLabRequest(api.lab.synthetic);
  const [last, setLast] = useState<Kind | null>(null);
  const seconds = useElapsed(req.startedAt);

  function generate(kind: Kind) {
    setLast(kind);
    void req.run(kind);
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
          <SyntheticBadge />
        </div>
        <p className="text-foreground/80">{t("lead")}</p>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-3 text-sm font-semibold">{t("choose")}</legend>
        <div className="grid gap-3 md:grid-cols-3">
          {KINDS.map(({ kind, icon: Icon, expected }) => (
            <button
              key={kind}
              type="button"
              onClick={() => generate(kind)}
              disabled={req.pending}
              aria-pressed={last === kind && req.data?.kind === kind}
              className={cn(
                "group flex h-full flex-col items-start gap-2 rounded-2xl border border-hairline bg-white/55 p-4 text-left transition hover:border-leaf/50 hover:bg-white/80 disabled:cursor-wait disabled:opacity-60 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]",
                last === kind && "border-leaf/60 ring-2 ring-leaf/30",
              )}
            >
              <span className="flex w-full items-center gap-2">
                <span className="grid size-9 place-items-center rounded-full bg-leaf/15 text-leaf-deep dark:text-lime">
                  {req.pending && last === kind ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Icon className="size-4" aria-hidden />}
                </span>
                <span className="font-semibold">{t(`kinds.${kind}.title`)}</span>
              </span>
              <span className="text-sm text-foreground/75">{t(`kinds.${kind}.desc`)}</span>
              <span className="mt-auto pt-1 text-xs text-muted-foreground">{t("expects", { verdict: tv(expected) })}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {req.pending && <Progress seconds={seconds} />}
      {req.error !== null && <LabError error={req.error} onRetry={last ? () => generate(last) : undefined} />}

      {req.data && (
        <section aria-busy={req.pending} aria-label={t("title")} className={cn("glass rounded-3xl p-4 transition-opacity sm:p-6", req.pending && "opacity-50")}>
          <SyntheticResultView data={req.data} />
        </section>
      )}
    </div>
  );
}
