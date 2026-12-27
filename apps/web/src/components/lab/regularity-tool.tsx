"use client";

import { Activity, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ExperimentalBadge } from "@/components/bp/badges";
import { FileDrop, type Picked } from "@/components/lab/file-drop";
import { LabError } from "@/components/lab/lab-error";
import { QualityList } from "@/components/lab/quality-list";
import { useLabRequest } from "@/components/lab/use-lab-request";
import { api } from "@/lib/api";
import type { LabRegularityResult, Regularity } from "@/lib/types";
import { cn } from "@/lib/utils";

function num(v: number | null | undefined, digits = 2): string {
  return v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(digits);
}

function Metric({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-hairline bg-white/45 p-4 dark:bg-white/[0.03]">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">{children}</div>
      <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export function RegularityReadout({ reg }: { reg: Regularity }) {
  const t = useTranslations("lab.regularity");
  const idx = Math.max(0, Math.min(100, reg.regularity_index));
  const tm = (k: string) => t(`metrics.${k}`);
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold">{t("index")}</p>
          <p className="text-xs text-muted-foreground">{t("indexScale")}</p>
        </div>
        <p className="mt-1 flex items-baseline gap-1">
          <span className="text-5xl font-semibold tracking-tight">{reg.regularity_index.toFixed(1)}</span>
          <span className="text-base text-muted-foreground">/ 100</span>
        </p>
        <div
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={reg.regularity_index}
          aria-label={t("indexLabel", { value: reg.regularity_index.toFixed(1) })}
          className="mt-3 h-3 w-full overflow-hidden rounded-full bg-violet-500/15"
        >
          <div className="h-full rounded-full bg-violet-600/80 dark:bg-violet-400/80" style={{ width: `${idx}%` }} />
        </div>
        <p className="mt-3 text-sm">
          {reg.validated && reg.label ? (
            <span className="font-semibold">{t("labelValidated", { label: t(`labels.${reg.label}`) })}</span>
          ) : (
            <span className="text-foreground/80">{t("noLabel")}</span>
          )}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Metric label={tm("concentration")} hint={tm("concentrationHint")}>
          <span className="num text-2xl font-semibold">{num(reg.spectral_concentration, 3)}</span>
        </Metric>
        <Metric label={tm("fwhm")} hint={tm("fwhmHint")}>
          <span className="num text-2xl font-semibold">{num(reg.peak_fwhm_bins, 2)}</span>
          <span className="text-sm text-muted-foreground">{tm("bins")}</span>
        </Metric>
        <Metric label={tm("cv")} hint={tm("cvHint")}>
          <span className="num text-2xl font-semibold">{num(reg.period_cv, 3)}</span>
          <span className="num text-sm text-muted-foreground">
            ({tm("cvH")} {num(reg.period_cv_horizontal, 3)} · {tm("cvV")} {num(reg.period_cv_vertical, 3)})
          </span>
        </Metric>
        <Metric label={tm("period")} hint={tm("periodHint")}>
          <span className="num text-2xl font-semibold">{num(reg.thread_period_px.warp, 1)}</span>
          <span className="text-sm text-muted-foreground">
            {tm("unit")} {tm("warp")} ·
          </span>
          <span className="num text-2xl font-semibold">{num(reg.thread_period_px.weft, 1)}</span>
          <span className="text-sm text-muted-foreground">
            {tm("unit")} {tm("weft")}
          </span>
        </Metric>
      </div>
    </div>
  );
}

function RegularityResultView({ data }: { data: LabRegularityResult }) {
  const t = useTranslations("lab.regularity");
  const tr = useTranslations("lab.result");
  if (!data.ok || !data.regularity) {
    return (
      <div className="space-y-2">
        <p className="font-semibold">{t("failed")}</p>
        {data.reasons && data.reasons.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {data.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{tr("reasonsNote")}</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        {data.fft_url && (
          <figure className="space-y-2">
            <p className="text-sm font-semibold">{t("fftTitle")}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from the API */}
            <img src={data.fft_url} alt={t("fftAlt")} className="aspect-square w-full rounded-2xl border border-hairline bg-black object-cover" />
            <figcaption className="text-xs text-muted-foreground">{t("fftCaption")}</figcaption>
          </figure>
        )}
        <RegularityReadout reg={data.regularity} />
      </div>
      {data.quality && <QualityList report={data.quality} title={tr("quality")} />}
    </div>
  );
}

export function RegularityTool() {
  const t = useTranslations("lab.regularity");
  const [photo, setPhoto] = useState<Picked | null>(null);
  const req = useLabRequest(api.lab.regularity);

  function submit() {
    if (photo) void req.run(photo.file);
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
          <ExperimentalBadge />
        </div>
        <p className="text-foreground/80">{t("lead")}</p>
        <p className="rounded-2xl border border-violet-300/60 bg-violet-50/70 p-3 text-sm text-violet-950 dark:border-violet-400/25 dark:bg-violet-400/10 dark:text-violet-100">
          {t("caveat")}
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <FileDrop
          id="lab-regularity"
          className="w-full sm:max-w-sm"
          label={t("photo")}
          hint={t("photoHint")}
          value={photo}
          onChange={setPhoto}
          disabled={req.pending}
        />
        <button
          type="button"
          onClick={submit}
          disabled={!photo || req.pending}
          className="lime-cta inline-flex h-12 items-center justify-center gap-2 self-start rounded-full px-6 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 sm:self-end"
        >
          {req.pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Activity className="size-5" aria-hidden />}
          {req.pending ? t("running") : t("submit")}
        </button>
      </div>

      {req.error !== null && <LabError error={req.error} onRetry={submit} />}

      {req.data && (
        <section aria-busy={req.pending} aria-label={t("title")} className={cn("glass rounded-3xl p-4 transition-opacity sm:p-6", req.pending && "opacity-50")}>
          <RegularityResultView data={req.data} />
        </section>
      )}
    </div>
  );
}
