"use client";

import { FileImage, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { formatNum, formatRate, SERIES, type SeriesKey } from "@/components/about/chart-utils";
import { RocChart } from "@/components/about/roc-chart";
import { ScoreHistogram } from "@/components/about/score-histogram";
import { Card, GREEN_TEXT } from "@/components/about/section";
import { formatDateTime, formatInt } from "@/lib/format";
import type { EvalRate, EvalResults } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "k/n (rate)" exactly as the eval file reports it. */
export function rateText(r: EvalRate | null | undefined): string {
  if (!r) return "—";
  return `${formatInt(r.k)}/${formatInt(r.n)} (${formatRate(r.rate)})`;
}

function methodKey(m: string | null | undefined): "rule_of_three" | "clopper_pearson" | null {
  const s = (m ?? "").toLowerCase();
  if (s.includes("three")) return "rule_of_three";
  if (s.includes("clopper")) return "clopper_pearson";
  return null;
}

function lightingKey(l: string): "daylight" | "tube" | "flash" | "indoor" | "mixed" | null {
  const s = l.toLowerCase();
  if (s.includes("day") || s.includes("sun")) return "daylight";
  if (s.includes("tube") || s.includes("fluor") || s.includes("cfl")) return "tube";
  if (s.includes("flash")) return "flash";
  if (s.includes("indoor")) return "indoor";
  if (s.includes("mix")) return "mixed";
  return null;
}

function plotHref(v: string): string {
  if (/^https?:\/\//.test(v) || v.startsWith("/")) return v;
  const clean = v.replace(/^eval\//, "");
  return clean.startsWith("plots/") ? `/eval/${clean}` : `/eval/plots/${clean}`;
}

function Tile({ label, k, n, rate, value, hint, emphasis = false }: { label: string; k?: number; n?: number; rate?: number | null; value?: string; hint?: ReactNode; emphasis?: boolean }) {
  return (
    <div className={cn("glass flex min-w-0 flex-col gap-1 rounded-3xl p-4 sm:p-5", emphasis && "ring-1 ring-leaf/40")}>
      <p className="text-sm text-muted-foreground">{label}</p>
      {value !== undefined ? (
        <p className="text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {formatInt(k)}
            <span className="text-lg text-muted-foreground sm:text-xl">/{formatInt(n)}</span>
          </span>
          <span className="text-sm font-medium text-foreground/80 sm:text-base">({formatRate(rate)})</span>
        </p>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="num text-right text-sm font-semibold">{value}</dd>
    </div>
  );
}

const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const td = "num px-3 py-2 text-sm";

export function EvalReport({ data }: { data: EvalResults }) {
  const t = useTranslations("about.results.report");
  const tch = useTranslations("about.results.charts");
  const locale = useLocale();
  const at = data.metrics.at_thresholds;
  const m = data.metrics;
  const T = data.thresholds;
  const mk = methodKey(at.far_upper_95_method);
  const methodLabel = mk ? t(`methods.${mk}`) : at.far_upper_95_method;
  const zeroFar = at.FAR.k === 0 && at.FAR.n > 0 && at.far_upper_95 !== null;
  const kinds: SeriesKey[] = ["genuine", "impostor", "same_bolt"];
  const plots = Object.entries(data.plots ?? {});
  const hist = data.histogram;
  const nb = (hist?.bin_edges?.length ?? 1) - 1;

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        {data.label ? <span className="font-medium text-foreground/80">{data.label} · </span> : null}
        {t("generated", { date: formatDateTime(data.generated_at, locale) })}
        {data.git_commit && <> · {t("commit", { commit: data.git_commit.slice(0, 7) })}</>}
      </p>

      {/* Headline error rates at the operating thresholds */}
      <div>
        <h4 className="mb-3 text-sm font-semibold">{t("atThresholds")}</h4>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label={t("far")} k={at.FAR.k} n={at.FAR.n} rate={at.FAR.rate} hint={t("farHint")} emphasis />
          <Tile label={t("frr")} k={at.FRR.k} n={at.FRR.n} rate={at.FRR.rate} hint={t("frrHint")} />
          <Tile label={t("farUpper")} value={formatRate(at.far_upper_95)} hint={t("method", { method: methodLabel || "—" })} emphasis />
          <Tile
            label={t("eer")}
            value={formatRate(m.eer)}
            hint={m.eer_threshold !== null ? t("atThreshold", { threshold: formatNum(m.eer_threshold) }) : undefined}
          />
        </div>
        {zeroFar && (
          <p className="mt-3 flex items-start gap-2 rounded-2xl border border-leaf/30 bg-leaf/10 p-3 text-sm">
            <ShieldAlert className={cn("mt-0.5 size-4 shrink-0", GREEN_TEXT)} aria-hidden />
            {t("zeroFar", { n: formatInt(at.FAR.n), upper: formatRate(at.far_upper_95) })}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Tile
            label={t("frrAtFar0")}
            value={formatRate(m.frr_at_far0)}
            hint={m.far0_threshold !== null ? t("frrAtFar0Hint", { threshold: formatNum(m.far0_threshold) }) : undefined}
          />
          <Tile label={t("inconclusiveGenuine")} k={at.inconclusive_genuine.k} n={at.inconclusive_genuine.n} rate={at.inconclusive_genuine.rate} hint={t("inconclusiveHint")} />
          <Tile label={t("inconclusiveImpostor")} k={at.inconclusive_impostor.k} n={at.inconclusive_impostor.n} rate={at.inconclusive_impostor.rate} hint={t("inconclusiveHint")} />
        </div>
      </div>

      {/* Dataset, comparison counts and thresholds */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Card>
          <h4 className="mb-1 text-sm font-semibold">{t("dataset")}</h4>
          <dl>
            {(["swatches", "same_bolt_groups", "enroll_captures", "test_captures", "rejected_captures"] as const).map((k) => (
              <Row key={k} label={t(`datasetItems.${k}`)} value={formatInt(data.dataset?.[k])} />
            ))}
          </dl>
          {data.dataset?.notes && <p className="mt-2 text-xs text-muted-foreground">{data.dataset.notes}</p>}
        </Card>
        <Card>
          <h4 className="mb-1 text-sm font-semibold">{t("comparisons")}</h4>
          <dl>
            {kinds.map((k) => (
              <Row
                key={k}
                label={t(`counts.${k}`)}
                value={
                  <span className="inline-flex items-center gap-2">
                    <span className={cn("size-2.5 rounded-sm", SERIES[k].bg)} aria-hidden />
                    {formatInt(data.counts?.[k])}
                  </span>
                }
              />
            ))}
          </dl>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {kinds.map((k) => {
              const s = data.score_summary?.[k];
              return s ? (
                <li key={k}>
                  {t("scoreSummary", { name: t(`counts.${k}`), min: formatNum(s.min), median: formatNum(s.median), max: formatNum(s.max), n: formatInt(s.n) })}
                </li>
              ) : null;
            })}
          </ul>
        </Card>
        <Card>
          <h4 className="mb-1 text-sm font-semibold">{t("thresholds")}</h4>
          <dl>
            <Row label={t("accept")} value={`T_accept = ${formatNum(T.T_accept)}`} />
            <Row label={t("reject")} value={`T_reject = ${formatNum(T.T_reject)}`} />
          </dl>
          <p className="mt-2 text-xs font-medium">{t("chosenBy")}</p>
          <p className="text-xs text-muted-foreground">{T.chosen_by || "—"}</p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
        <Card className="min-w-0">
          <h4 className="text-sm font-semibold">{tch("histTitle")}</h4>
          <p className="mb-3 text-xs text-muted-foreground">{tch("histDesc")}</p>
          <ScoreHistogram histogram={hist} tAccept={T.T_accept} tReject={T.T_reject} />
          {nb > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer rounded text-xs font-medium text-foreground/80 hover:text-foreground">{tch("table")}</summary>
              <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-hairline">
                <table className="w-full">
                  <caption className="sr-only">{tch("histTitle")}</caption>
                  <thead className="sticky top-0 bg-background/95">
                    <tr>
                      <th scope="col" className={th}>
                        {tch("tableBin")}
                      </th>
                      {kinds.map((k) => (
                        <th key={k} scope="col" className={cn(th, "text-right")}>
                          {t(`counts.${k}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: nb }, (_, b) => (
                      <tr key={b} className="border-t border-hairline">
                        <th scope="row" className={cn(td, "text-left font-medium")}>
                          {formatNum(hist.bin_edges[b])}–{formatNum(hist.bin_edges[b + 1])}
                        </th>
                        {kinds.map((k) => (
                          <td key={k} className={cn(td, "text-right")}>
                            {formatInt(hist[k]?.[b] ?? 0)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </Card>
        <Card className="min-w-0">
          <h4 className="text-sm font-semibold">{tch("rocTitle")}</h4>
          <p className="mb-3 text-xs text-muted-foreground">{tch("rocDesc")}</p>
          <RocChart roc={data.roc} tAccept={T.T_accept} />
          {data.roc.length > 0 && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer rounded text-xs font-medium text-foreground/80 hover:text-foreground">{tch("table")}</summary>
              <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-hairline">
                <table className="w-full">
                  <caption className="sr-only">{tch("rocTitle")}</caption>
                  <thead className="sticky top-0 bg-background/95">
                    <tr>
                      <th scope="col" className={th}>
                        {tch("threshold")}
                      </th>
                      <th scope="col" className={cn(th, "text-right")}>
                        {tch("far")}
                      </th>
                      <th scope="col" className={cn(th, "text-right")}>
                        {tch("tpr")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.roc.map((p, i) => (
                      <tr key={i} className="border-t border-hairline">
                        <th scope="row" className={cn(td, "text-left font-medium")}>
                          {formatNum(p.threshold)}
                        </th>
                        <td className={cn(td, "text-right")}>{formatRate(p.far)}</td>
                        <td className={cn(td, "text-right")}>{formatRate(p.tpr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </Card>
      </div>

      {/* Same-bolt impostors and the QR-only baseline */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <h4 className="text-sm font-semibold">{t("sameBolt")}</h4>
          <p className="mb-2 text-xs text-muted-foreground">{t("sameBoltLead")}</p>
          {m.same_bolt ? (
            <dl>
              <Row label={t("sameBoltFar")} value={rateText(m.same_bolt.FAR)} />
              <Row label={t("sameBoltUpper")} value={formatRate(m.same_bolt.far_upper_95)} />
              <Row label={t("sameBoltMax")} value={formatNum(m.same_bolt.max_score)} />
            </dl>
          ) : (
            <p className="text-sm">{t("sameBoltNone")}</p>
          )}
        </Card>
        <Card>
          <h4 className="mb-2 text-sm font-semibold">{t("baseline")}</h4>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th scope="col" className={cn(th, "pl-0")}>
                    {t("baselineMethod")}
                  </th>
                  <th scope="col" className={cn(th, "pr-0 text-right")}>
                    {t("baselineCopied")}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-hairline">
                  <th scope="row" className={cn(td, "pl-0 text-left font-medium")}>
                    {t("qrOnly")}
                  </th>
                  <td className={cn(td, "pr-0 text-right font-semibold")}>{formatRate(data.baseline_qr_only?.copied_tag_accept_rate)}</td>
                </tr>
                <tr className="border-t border-hairline">
                  <th scope="row" className={cn(td, "pl-0 text-left font-medium")}>
                    {t("ours")} <span className="block text-xs font-normal text-muted-foreground">{t("oursNote")}</span>
                  </th>
                  <td className={cn(td, "pr-0 text-right font-semibold")}>{rateText(at.FAR)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {data.baseline_qr_only?.note && <p className="mt-2 text-xs text-muted-foreground">{data.baseline_qr_only.note}</p>}
        </Card>
      </div>

      {/* By lighting */}
      {data.by_lighting?.length > 0 && (
        <Card>
          <h4 className="mb-2 text-sm font-semibold">{t("lighting")}</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead>
                <tr>
                  <th scope="col" className={cn(th, "pl-0")}>
                    {t("lightingCols.lighting")}
                  </th>
                  <th scope="col" className={cn(th, "text-right")}>
                    {t("lightingCols.n")}
                  </th>
                  <th scope="col" className={cn(th, "text-right")}>
                    {t("lightingCols.frr")}
                  </th>
                  <th scope="col" className={cn(th, "pr-0 text-right")}>
                    {t("lightingCols.median")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.by_lighting.map((row) => {
                  const lk = lightingKey(row.lighting);
                  return (
                    <tr key={row.lighting} className="border-t border-hairline">
                      <th scope="row" className={cn(td, "pl-0 text-left font-medium")}>
                        {lk ? t(`lightingNames.${lk}`) : row.lighting}
                      </th>
                      <td className={cn(td, "text-right")}>{formatInt(row.n_genuine)}</td>
                      <td className={cn(td, "text-right")}>{rateText(row.FRR)}</td>
                      <td className={cn(td, "pr-0 text-right")}>{formatNum(row.median_score)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Regularity classifier, only if the eval produced one */}
      {data.regularity && (
        <Card>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold">{t("regularity")}</h4>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-xs font-medium",
                data.regularity.validated ? "border-leaf/40 bg-leaf/10 text-[#2e5e1f] dark:text-lime" : "border-violet-300/70 bg-violet-50/80 text-violet-900 dark:border-violet-400/30 dark:bg-violet-400/10 dark:text-violet-200",
              )}
            >
              {data.regularity.validated ? t("validated") : t("notValidated")}
            </span>
          </div>
          <dl className="max-w-md">
            <Row label={t("regN")} value={formatInt(data.regularity.n)} />
            <Row
              label={t("cvAccuracy")}
              value={
                <>
                  {formatRate(data.regularity.cv_accuracy)}
                  {data.regularity.ci95 && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {t("ci", { lo: formatRate(data.regularity.ci95[0]), hi: formatRate(data.regularity.ci95[1]) })}
                    </span>
                  )}
                </>
              }
            />
          </dl>
          {data.regularity.note && <p className="mt-2 text-xs text-muted-foreground">{data.regularity.note}</p>}
        </Card>
      )}

      {plots.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold">{t("plots")}</h4>
          <ul className="flex flex-wrap gap-2">
            {plots.map(([name, path]) => (
              <li key={name}>
                <a
                  href={plotHref(path)}
                  target="_blank"
                  rel="noreferrer"
                  className="glass inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium hover:bg-white/80 dark:hover:bg-white/10"
                >
                  <FileImage className="size-4" aria-hidden /> {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
