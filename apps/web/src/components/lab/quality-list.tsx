"use client";

import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";

import type { QualityReport } from "@/lib/types";
import { cn } from "@/lib/utils";

const KNOWN = ["pixel_density", "perspective", "sharpness", "glare", "darkness"];

function fmt(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return Math.abs(v) >= 100 ? Math.round(v).toString() : Number(v.toFixed(2)).toString();
}

/** The five capture-quality gates with value vs threshold; the server's message is shown on failures. */
export function QualityList({ report, title, className }: { report: QualityReport; title: string; className?: string }) {
  const t = useTranslations("lab.result");
  return (
    <div className={cn("rounded-2xl border border-hairline bg-white/40 p-4 dark:bg-white/[0.03]", className)}>
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <ul className="space-y-2">
        {report.checks.map((c) => (
          <li key={c.name} className="flex items-start gap-2.5 text-sm">
            <span
              className={cn(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                c.passed ? "bg-leaf/20 text-[#2e5e1f] dark:text-lime" : "bg-danger/15 text-[#a3242a] dark:text-[#ff9a9d]",
              )}
            >
              {c.passed ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
              <span className="sr-only">{c.passed ? t("pass") : t("fail")}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">{KNOWN.includes(c.name) ? t(`checks.${c.name}`) : c.name}</span>
                <span className="num text-xs text-muted-foreground">{t("valueVs", { value: fmt(c.value), threshold: c.threshold })}</span>
              </span>
              {!c.passed && c.message && <span className="block text-xs text-foreground/75">{c.message}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
