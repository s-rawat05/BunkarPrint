"use client";

import { MapPin, Radar, ShieldAlert } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useConsole } from "@/components/console/console-context";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useLocaleChoice } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function AlertsView() {
  const t = useTranslations("console.alerts");
  const tp = useTranslations("console.piece");
  const { dashboard, coopKey, refresh } = useConsole();
  const [locale] = useLocaleChoice();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [busy, setBusy] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const all = dashboard?.alerts ?? [];
  const list = all.filter((a) => (tab === "open" ? !a.resolved : a.resolved));

  async function resolve(id: string) {
    setBusy(id);
    try {
      await api.coop.resolveAlert(coopKey, id);
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-3 text-[44px] font-semibold leading-none tracking-[-0.03em] sm:text-[56px]">
          <Radar className="size-10 text-leaf" aria-hidden /> {t("title")}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="flex gap-2" role="tablist">
        {(["open", "resolved"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("h-10 rounded-full px-4 text-sm font-medium", tab === k ? "bg-leaf text-white" : "glass text-foreground/75")}
          >
            {k === "open" ? t("open") : t("resolvedTab")} ({all.filter((a) => (k === "open" ? !a.resolved : a.resolved)).length})
          </button>
        ))}
      </div>
      {!dashboard && <div className="skeleton h-40 rounded-3xl" aria-busy="true" />}
      {dashboard && list.length === 0 && <p className="glass rounded-3xl p-8 text-center text-muted-foreground">{t("empty")}</p>}
      <ul className="space-y-3">
        {list.map((a, i) => (
          <motion.li
            key={a.id}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn("rounded-3xl border p-5", a.resolved ? "glass" : "border-danger/30 bg-danger/[0.07] backdrop-blur-xl")}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-semibold text-danger">
                  <ShieldAlert className="size-5" aria-hidden /> {t("tagCloned")}
                </p>
                <Link href={`/console/pieces/${a.piece_id}`} className="mt-1 block text-lg font-medium hover:underline">
                  {a.piece_title ?? a.piece_id} <span className="font-mono text-sm text-muted-foreground">{a.piece_id}</span>
                </Link>
              </div>
              {!a.resolved && (
                <button disabled={busy === a.id} onClick={() => resolve(a.id)} className="glass h-11 rounded-full px-4 text-sm font-medium">
                  {tp("resolve")}
                </button>
              )}
            </div>
            <p className="mt-2 text-sm">{t("mismatches", { count: a.details.mismatch_count ?? 0 })}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" aria-hidden />
              {a.details.cities?.length ? t("cities", { cities: a.details.cities.join(", ") }) : t("noCities")}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {t("firstSeen", { time: formatDateTime(a.details.first_seen, locale) })} · {t("lastSeen", { time: formatDateTime(a.details.last_seen, locale) })}
            </p>
            {!!a.details.verification_ids?.length && (
              <ol className="mt-3 flex flex-wrap gap-2">
                {a.details.verification_ids.slice(-8).map((vid, k) => (
                  <li key={vid}>
                    <Link href={`/result/${vid}`} className="glass inline-flex h-8 items-center rounded-full px-3 font-mono text-[12px] hover:underline">
                      #{k + 1} {vid.slice(0, 8)}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
