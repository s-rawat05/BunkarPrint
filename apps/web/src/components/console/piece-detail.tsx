"use client";

import { ArrowLeft, ExternalLink, FileDown, MapPin, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";

import { SampleBadge, StatusBadge, SyntheticBadge } from "@/components/bp/badges";
import { SignatureBadge } from "@/components/bp/signature-badge";
import { useConsole } from "@/components/console/console-context";
import { HatchedBar } from "@/components/console/piece-cards";
import { VerdictPill } from "@/components/console/verdict-pill";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime, formatInt } from "@/lib/format";
import { useLocaleChoice } from "@/lib/i18n";
import type { PieceDetail as Detail } from "@/lib/types";

export function PieceDetail() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("console.piece");
  const tc = useTranslations("common");
  const ta = useTranslations("console.alerts");
  const { coopKey, refresh } = useConsole();
  const [locale] = useLocaleChoice();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.coop
      .piece(coopKey, id)
      .then((d) => (setData(d), setError(null)))
      .catch((e) => setError(errorMessage(e)));
  }, [coopKey, id]);

  useEffect(load, [load]);

  async function resolve(alertId: string) {
    await api.coop.resolveAlert(coopKey, alertId);
    load();
    refresh();
  }

  if (error) return <p role="alert" className="rounded-2xl bg-danger/10 p-4 text-danger">{error}</p>;
  if (!data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-14 w-80 rounded-2xl" />
        <div className="skeleton h-48 rounded-3xl" />
        <div className="skeleton h-64 rounded-3xl" />
      </div>
    );
  }
  const p = data.piece;
  return (
    <div className="space-y-6">
      <Link href="/console/pieces" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> {t("back")}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted-foreground">{p.id}</p>
          <h1 className="text-[36px] font-semibold leading-tight tracking-[-0.02em] sm:text-[48px]">{p.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={p.status} />
            {p.is_demo && <SampleBadge />}
            {p.weaver.sample_profile && <SampleBadge profile />}
            <span className="text-sm text-muted-foreground">
              {tc(`product.${p.product_type}`)} · {data.weaver.display_name}
              {p.weaver.cluster ? ` · ${p.weaver.cluster}` : ""}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={api.tagPdfUrl(p.id)} target="_blank" rel="noreferrer" className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium">
            <FileDown className="size-4" aria-hidden /> {t("downloadA4")}
          </a>
          <a href={api.tagPdfUrl(p.id, "label")} target="_blank" rel="noreferrer" className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium">
            <FileDown className="size-4" aria-hidden /> {t("downloadLabel")}
          </a>
          {p.status !== "draft" && (
            <Link href={`/v/${p.id}`} className="lime-cta inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold">
              <ExternalLink className="size-4" aria-hidden /> {t("publicPage")}
            </Link>
          )}
        </div>
      </div>

      {p.status === "draft" && (
        <p className="rounded-2xl bg-amber-50/80 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          {t("draftNote")}{" "}
          <Link href={`/console/register?piece=${p.id}`} className="font-semibold underline">
            →
          </Link>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="glass rounded-3xl p-5" aria-labelledby="caps">
          <h2 id="caps" className="text-lg font-medium">
            {t("captures")}
          </h2>
          <p className="text-[13px] text-muted-foreground">{t("capturesNote")}</p>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {data.captures.map((c, i) => (
              <li key={c.id} className="space-y-1.5">
                {c.preview_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL */
                  <img src={c.preview_url} alt={`${p.id} capture ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
                ) : (
                  <div className="aspect-square rounded-2xl bg-muted" />
                )}
                <p className="num text-[12px] text-muted-foreground">
                  {t("keypoints", { count: formatInt(c.n_keypoints) })} · {t("sharpness", { value: Math.round(c.sharpness) })}
                </p>
                {c.synthetic && <SyntheticBadge className="px-1.5 py-0.5 text-[10px]" />}
              </li>
            ))}
          </ul>
        </section>
        <section className="glass space-y-4 rounded-3xl p-5" aria-labelledby="cert">
          <h2 id="cert" className="text-lg font-medium">
            {t("certificate")}
          </h2>
          <SignatureBadge certificate={p.certificate} signature={p.signature} showExplain />
          {p.certificate && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t("daysOnLoom")}</dt>
              <dd>{p.days_on_loom ?? "—"}</dd>
              <dt className="text-muted-foreground">{t("enrolled")}</dt>
              <dd>{formatDateTime(p.enrolled_at, locale)}</dd>
              <dt className="text-muted-foreground">{t("fingerprint")}</dt>
              <dd className="break-all font-mono text-[12px]">{p.certificate.fp_sha256}</dd>
            </dl>
          )}
        </section>
      </div>

      {data.alerts.length > 0 && (
        <section className="space-y-3" aria-labelledby="alerts">
          <h2 id="alerts" className="text-lg font-medium">
            {t("alerts")}
          </h2>
          {data.alerts.map((a) => (
            <div key={a.id} className={`rounded-3xl border p-4 ${a.resolved ? "glass" : "border-danger/30 bg-danger/8"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-medium text-danger">
                  <ShieldAlert className="size-4" aria-hidden /> {ta("tagCloned")}
                </p>
                {a.resolved ? (
                  <span className="text-sm text-muted-foreground">{t("resolved")}</span>
                ) : (
                  <button onClick={() => resolve(a.id)} className="glass h-10 rounded-full px-4 text-sm font-medium">
                    {t("resolve")}
                  </button>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {ta("mismatches", { count: a.details.mismatch_count ?? 0 })} ·{" "}
                {a.details.cities?.length ? ta("cities", { cities: a.details.cities.join(", ") }) : ta("noCities")}
              </p>
            </div>
          ))}
        </section>
      )}

      <section className="glass rounded-3xl p-5" aria-labelledby="timeline">
        <h2 id="timeline" className="text-lg font-medium">
          {t("timeline")}
        </h2>
        {data.verifications.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t("noVerifications")}</p>
        ) : (
          <ol className="mt-4 space-y-0">
            {data.verifications.map((v) => (
              <li key={v.id} className="relative flex flex-wrap items-center gap-x-3 gap-y-1.5 border-l border-hairline py-3 pl-5">
                <span
                  className={`absolute -left-[5px] top-1/2 size-2.5 -translate-y-1/2 rounded-full ${v.verdict === "authentic" ? "bg-leaf" : v.verdict === "mismatch" ? "bg-danger" : "bg-warning"}`}
                  aria-hidden
                />
                <Link href={`/result/${v.id}`} className="hover:underline">
                  <VerdictPill verdict={v.verdict} />
                </Link>
                <span className="order-3 flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 sm:order-none sm:w-auto sm:flex-1">
                  <span className="w-24 shrink-0">
                    <HatchedBar pct={v.strength_pct} tone={v.verdict === "mismatch" ? "danger" : "leaf"} />
                  </span>
                  <span className="num text-[13px] text-muted-foreground">{v.inliers === null ? "—" : `${formatInt(v.inliers)} ${tc("units.inliers")}`}</span>
                  <span className="hidden items-center gap-1 truncate text-[13px] text-muted-foreground sm:flex">
                    <MapPin className="size-3.5" aria-hidden /> {v.city ?? t("unknownCity")}
                  </span>
                  {v.is_test && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{t("test")}</span>}
                </span>
                <time className="ml-auto text-[12px] text-muted-foreground" dateTime={v.created_at}>
                  {formatDateTime(v.created_at, locale)}
                </time>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-[12px] text-muted-foreground">
          T_accept {data.thresholds.T_accept} · T_reject {data.thresholds.T_reject} ({data.thresholds.source}) · {formatDate(p.enrolled_at, locale)}
        </p>
      </section>
    </div>
  );
}
