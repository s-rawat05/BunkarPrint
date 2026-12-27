"use client";

import { useTranslations } from "next-intl";

import type { Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONE: Record<Verdict, string> = {
  authentic: "bg-leaf/12 text-leaf-deep dark:text-lime border-leaf/30",
  mismatch: "bg-danger/10 text-danger border-danger/30",
  inconclusive: "bg-warning/12 text-[#8a5a00] dark:text-warning border-warning/40",
  no_record: "bg-black/5 text-foreground/70 border-black/10 dark:bg-white/5 dark:border-white/10",
  bad_capture: "bg-black/5 text-foreground/70 border-black/10 dark:bg-white/5 dark:border-white/10",
};

const DOT: Record<Verdict, string> = {
  authentic: "bg-leaf",
  mismatch: "bg-danger",
  inconclusive: "bg-warning",
  no_record: "bg-foreground/40",
  bad_capture: "bg-foreground/40",
};

export function VerdictPill({ verdict, className }: { verdict: Verdict; className?: string }) {
  const t = useTranslations("common.verdict");
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium", TONE[verdict], className)}>
      <span className={cn("size-1.5 rounded-full", DOT[verdict])} aria-hidden />
      {t(verdict)}
    </span>
  );
}
