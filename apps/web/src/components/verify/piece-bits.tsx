"use client";

import { ArrowRight, Ban, Siren } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { SampleBadge, StatusBadge } from "@/components/bp/badges";
import { formatDateTime } from "@/lib/format";
import type { PiecePublic } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Red banner on a piece whose tag has been caught on different cloth (Clone Radar). */
export function FlaggedBanner({ piece, className }: { piece: PiecePublic; className?: string }) {
  const t = useTranslations("verify.piece");
  const locale = useLocale();
  const d = piece.clone_alert?.details;
  return (
    <div role="alert" className={cn("rounded-3xl border border-danger/40 bg-[#fdecec]/90 p-5 text-[#7a1418] shadow-[0_12px_40px_-20px_rgb(229_72_77/0.6)] backdrop-blur-xl dark:bg-[#3a1214]/85 dark:text-[#ffd5d6]", className)}>
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger text-white">
          <Siren className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-1.5">
          <p className="text-[17px] font-semibold leading-snug">{t("flaggedTitle")}</p>
          {typeof d?.mismatch_count === "number" && <p className="text-[15px]">{t("flaggedCount", { count: d.mismatch_count })}</p>}
          {d?.cities && d.cities.length > 0 && <p className="text-[15px]">{t("flaggedCities", { cities: d.cities.join(", ") })}</p>}
          {d?.last_seen && <p className="text-[13px] opacity-80">{t("flaggedLastSeen", { date: formatDateTime(d.last_seen, locale) })}</p>}
        </div>
      </div>
    </div>
  );
}

export function RevokedBanner({ className }: { className?: string }) {
  const t = useTranslations("verify.piece");
  return (
    <div role="status" className={cn("glass-strong rounded-3xl border-black/10 p-5 dark:border-white/15", className)}>
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground/10 text-foreground/70">
          <Ban className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="text-[17px] font-semibold leading-snug">{t("revokedTitle")}</p>
          <p className="text-[15px] text-foreground/75">{t("revokedBody")}</p>
        </div>
      </div>
    </div>
  );
}

/** Compact piece card for the result page. */
export function PieceSummary({ piece, source }: { piece: PiecePublic; source: "qr" | "form" | null }) {
  const t = useTranslations("verify");
  const tp = useTranslations("common.product");
  return (
    <section className="glass rounded-3xl p-5 sm:p-6" aria-labelledby="piece-summary-title">
      <h2 id="piece-summary-title" className="mb-4 text-lg font-semibold tracking-tight">
        {t("result.pieceTitle")}
      </h2>
      <div className="flex gap-4">
        {piece.window_preview_url && (
          // eslint-disable-next-line @next/next/no-img-element -- signed API URL, already a small crop
          <img src={piece.window_preview_url} alt={t("piece.windowAlt")} className="size-20 shrink-0 rounded-2xl object-cover shadow-sm" loading="lazy" />
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-[17px] font-semibold leading-snug">{piece.title}</p>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <span className="font-mono text-foreground/80">{piece.id}</span>
            <span aria-hidden>·</span>
            <span>{tp(piece.product_type)}</span>
            {piece.weaver.cluster && (
              <>
                <span aria-hidden>·</span>
                <span>{piece.weaver.cluster}</span>
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge status={piece.status} />
            {piece.is_demo && <SampleBadge />}
          </div>
          {source && <p className="text-[13px] text-muted-foreground">{source === "qr" ? t("result.idFromQr") : t("result.idFromForm")}</p>}
        </div>
      </div>
      <Link
        href={`/v/${piece.id}`}
        className="glass-strong mt-4 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-4 text-sm font-semibold hover:bg-white/85 dark:hover:bg-white/15"
      >
        {t("result.openPiece")} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
