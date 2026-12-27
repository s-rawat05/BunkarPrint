"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { SampleBadge, StatusBadge } from "@/components/bp/badges";
import { useConsole } from "@/components/console/console-context";
import { HatchedBar } from "@/components/console/piece-cards";
import { VerdictPill } from "@/components/console/verdict-pill";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatInt } from "@/lib/format";
import { useLocaleChoice } from "@/lib/i18n";
import type { PieceStatus, PieceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: (PieceStatus | "all")[] = ["all", "active", "flagged", "revoked", "draft"];

export function PiecesList() {
  const t = useTranslations("console.pieces");
  const ts = useTranslations("common.status");
  const { coopKey, coop, search } = useConsole();
  const [locale] = useLocaleChoice();
  const [pieces, setPieces] = useState<PieceSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  useEffect(() => {
    api.coop.pieces(coopKey).then(setPieces).catch((e) => setError(errorMessage(e)));
  }, [coopKey]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (pieces ?? []).filter(
      (p) =>
        (filter === "all" || p.status === filter) &&
        (!q || [p.id, p.title, p.weaver_name, p.weaver_cluster ?? ""].some((f) => f.toLowerCase().includes(q))),
    );
  }, [pieces, filter, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[44px] font-semibold leading-none tracking-[-0.03em] sm:text-[56px]">{t("title")}</h1>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {pieces ? t("subtitle", { count: pieces.length, coop: coop.name }) : "\u00a0"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("colStatus")}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn("h-10 rounded-full px-4 text-sm font-medium transition", filter === f ? "bg-leaf text-white" : "glass text-foreground/75 hover:text-foreground")}
          >
            {f === "all" ? t("filterAll") : ts(f)}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-danger/10 p-4 text-danger">{error}</p>}
      {!pieces && !error && (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      )}
      {pieces && (
        <div className="glass overflow-hidden rounded-3xl">
          <div className="hidden grid-cols-[1.6fr_0.7fr_0.5fr_1fr_0.8fr_24px] gap-4 border-b border-hairline px-5 py-3 text-[12px] text-muted-foreground md:grid">
            <span>{t("colPiece")}</span>
            <span>{t("colStatus")}</span>
            <span>{t("colChecks")}</span>
            <span>{t("colLast")}</span>
            <span>{t("colEnrolled")}</span>
            <span />
          </div>
          <ul>
            {shown.map((p) => (
              <li key={p.id} className="border-b border-hairline last:border-b-0">
                <Link
                  href={`/console/pieces/${p.id}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition hover:bg-white/50 md:grid-cols-[1.6fr_0.7fr_0.5fr_1fr_0.8fr_24px] dark:hover:bg-white/5"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                      <span className="font-mono">{p.id}</span> · {p.weaver_name}
                      {p.is_demo && <SampleBadge className="px-1.5 py-0.5 text-[10px]" />}
                    </span>
                  </span>
                  <span className="justify-self-end md:justify-self-start">
                    <StatusBadge status={p.status} />
                  </span>
                  <span className="num text-[15px] md:text-base">
                    {formatInt(p.verifications)}
                    <span className="ml-1 text-[12px] text-muted-foreground md:hidden">{t("checks", { count: p.verifications })}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {p.last_verdict ? <VerdictPill verdict={p.last_verdict} /> : <span className="text-[12px] text-muted-foreground">—</span>}
                    <span className="hidden w-20 lg:block">
                      <HatchedBar pct={p.last_strength_pct} tone={p.last_verdict === "mismatch" ? "danger" : "leaf"} />
                    </span>
                  </span>
                  <span className="hidden text-[13px] text-muted-foreground md:block">{formatDate(p.enrolled_at, locale)}</span>
                  <ChevronRight className="hidden size-4 text-muted-foreground md:block" aria-hidden />
                </Link>
              </li>
            ))}
            {shown.length === 0 && <li className="px-5 py-10 text-center text-muted-foreground">{t("empty")}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
