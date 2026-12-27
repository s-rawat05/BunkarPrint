"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { CountUp } from "@/components/bp/count-up";
import { api, API_CONFIGURED } from "@/lib/api";
import { formatInt, timeAgo } from "@/lib/format";
import type { Stats } from "@/lib/types";

/** Real counts from GET /stats — nothing here is typed by hand. */
export function LiveStats() {
  const t = useTranslations("landing.stats");
  const tc = useTranslations("common");
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .stats()
        .then((s) => alive && (setStats(s), setFailed(false)))
        .catch(() => alive && setFailed(true));
    load();
    const id = window.setInterval(load, 20_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const items = stats
    ? [
        { value: stats.pieces, label: t("pieces") },
        { value: stats.verifications, label: t("verifications") },
        { value: stats.authentic_rate === null ? null : Math.round(stats.authentic_rate * 100), label: t("authentic"), unit: "%" },
        { value: stats.clone_alerts, label: t("alerts") },
      ]
    : [];

  return (
    <section aria-labelledby="stats-title" className="glass-panel p-5 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stats-title" className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-leaf opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-leaf" />
          </span>
          {t("title")}
        </h2>
        {stats && <p className="text-[13px] text-muted-foreground">{t("updated", { time: timeAgo(stats.updated_at) })}</p>}
      </div>
      {failed && !stats && <p className="mt-4 text-sm text-muted-foreground">{API_CONFIGURED ? t("offline") : tc("errors.notConnected")}</p>}
      {!stats && !failed && (
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      )}
      {stats && (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
            {items.map((it, i) => (
              <div key={it.label} className="glass rounded-2xl p-4">
                <dd className="flex items-baseline gap-1">
                  <CountUp value={it.value} delay={i * 0.06} className="num text-[44px] font-medium leading-none" />
                  {it.unit && it.value !== null && <span className="text-muted-foreground">{it.unit}</span>}
                </dd>
                <dt className="mt-2 text-[13px] text-muted-foreground">{it.label}</dt>
              </div>
            ))}
          </dl>
          {(stats.pieces_sample > 0 || stats.verifications_sample > 0) && (
            <p className="mt-4 flex items-start gap-2 text-[13px] text-amber-900 dark:text-amber-200">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("sampleNote", { pieces: formatInt(stats.pieces_sample), verifications: formatInt(stats.verifications_sample) })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
