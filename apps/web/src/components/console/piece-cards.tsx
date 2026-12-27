"use client";

import { Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { SampleBadge, StatusBadge } from "@/components/bp/badges";
import { useConsole } from "@/components/console/console-context";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/api";
import { formatInt } from "@/lib/format";
import type { PieceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Thin progress bar; the unfilled track is hatched like the reference. */
export function HatchedBar({ pct, delay = 0, tone = "leaf" }: { pct: number | null; delay?: number; tone?: "leaf" | "danger" | "warning" }) {
  const reduce = useReducedMotion();
  const fill = { leaf: "bg-leaf", danger: "bg-danger", warning: "bg-warning" }[tone];
  return (
    <div className="hatch relative h-1.5 w-full overflow-hidden rounded-full" aria-hidden>
      {pct !== null && (
        <motion.div
          className={cn("absolute inset-y-0 left-0 rounded-full", fill)}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${Math.max(2, pct)}%` }}
          transition={{ delay, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
    </div>
  );
}

function toneFor(p: PieceSummary): "leaf" | "danger" | "warning" {
  if (p.last_verdict === "mismatch") return "danger";
  if (p.last_verdict === "inconclusive") return "warning";
  return "leaf";
}

export function PieceCard({ piece, index, highlight, onChanged }: { piece: PieceSummary; index: number; highlight?: boolean; onChanged: () => void }) {
  const t = useTranslations("console.overview");
  const { coopKey } = useConsole();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = piece.status === "active";
  const isDraft = piece.status === "draft";

  async function change(status: "active" | "flagged" | "revoked") {
    setBusy(true);
    setError(null);
    try {
      await api.coop.setStatus(coopKey, piece.id, status);
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.5 + index * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={cn("glass rounded-3xl p-4 transition", highlight && "ring-2 ring-leaf shadow-[0_0_0_6px_rgb(107_163_74/0.15)]")}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/console/pieces/${piece.id}`} className="line-clamp-1 font-semibold hover:underline">
            {piece.title}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
            <span className="font-mono">{piece.id}</span>· {piece.weaver_name}
            {piece.sample_profile && <SampleBadge profile className="px-1.5 py-0.5 text-[10px]" />}
          </p>
        </div>
        {isDraft ? (
          <StatusBadge status="draft" />
        ) : (
          <Switch
            checked={active}
            onCheckedChange={() => setOpen(true)}
            aria-label={active ? t("toggleActive") : t("toggleInactive")}
            className="mt-0.5 data-[size=default]:h-6 data-[size=default]:w-11 [&>span]:data-[size=default]:size-5"
          />
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="num text-[32px] font-medium leading-none">{formatInt(piece.verifications)}</span>
        <span className="text-[13px] text-muted-foreground">{t("verifications", { count: piece.verifications })}</span>
        {!isDraft && !active && <StatusBadge status={piece.status} className="ml-auto" />}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <HatchedBar pct={piece.last_strength_pct} delay={0.8 + index * 0.08} tone={toneFor(piece)} />
        <span className="num w-10 shrink-0 text-right text-[12px] text-muted-foreground">
          {piece.last_strength_pct === null ? "—" : `${piece.last_strength_pct}%`}
        </span>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{piece.last_strength_pct === null ? t("noMatchYet") : t("matchStrength")}</p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="glass-strong sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("confirmTitle", { id: piece.id })}</DialogTitle>
            <DialogDescription>{t("confirmBody")}</DialogDescription>
          </DialogHeader>
          {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="flex flex-col gap-2">
            {active ? (
              <>
                <button disabled={busy} onClick={() => change("flagged")} className="h-11 rounded-full bg-danger/10 px-4 text-sm font-semibold text-danger hover:bg-danger/15">
                  {t("confirmFlag")}
                </button>
                <button disabled={busy} onClick={() => change("revoked")} className="glass h-11 rounded-full px-4 text-sm font-semibold">
                  {t("confirmRevoke")}
                </button>
              </>
            ) : (
              <button disabled={busy} onClick={() => change("active")} className="lime-cta h-11 rounded-full px-4 text-sm font-semibold">
                {t("confirmActivate")}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </motion.li>
  );
}

export function RecentPieces({ pieces, highlightId, onChanged }: { pieces: PieceSummary[]; highlightId?: string | null; onChanged: () => void }) {
  const t = useTranslations("console.overview");
  return (
    <section aria-labelledby="recent-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 id="recent-title" className="text-[22px] font-medium tracking-tight">
          {t("recent")}
        </h2>
        <Link href="/console/register" className="glass-strong inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-medium">
          <Plus className="size-4" aria-hidden /> {t("registerPiece")}
        </Link>
      </div>
      <ul className="flex flex-col gap-3">
        {pieces.map((p, i) => (
          <PieceCard key={p.id} piece={p} index={i} highlight={p.id === highlightId} onChanged={onChanged} />
        ))}
      </ul>
      <Link href="/console/pieces" className="self-end text-[13px] text-muted-foreground hover:text-foreground">
        {t("viewAll")} →
      </Link>
    </section>
  );
}
