"use client";

import { CircleAlert, CircleCheck, CircleHelp, CircleX, Camera } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

// Text colours are darker than the brand fills so small text keeps AA contrast on glass.
const STYLE: Record<Verdict, string> = {
  authentic: "border-leaf/40 bg-leaf/15 text-[#2e5e1f] dark:text-lime",
  mismatch: "border-danger/40 bg-danger/12 text-[#a3242a] dark:text-[#ff9a9d]",
  inconclusive: "border-warning/50 bg-warning/15 text-[#7a4f00] dark:text-warning",
  bad_capture: "border-black/15 bg-black/5 text-foreground/80 dark:border-white/15 dark:bg-white/8",
  no_record: "border-black/15 bg-black/5 text-foreground/80 dark:border-white/15 dark:bg-white/8",
};

const ICON: Record<Verdict, typeof CircleCheck> = {
  authentic: CircleCheck,
  mismatch: CircleX,
  inconclusive: CircleHelp,
  bad_capture: Camera,
  no_record: CircleAlert,
};

export function VerdictPill({ verdict, size = "md", className }: { verdict: Verdict; size?: "sm" | "md" | "lg"; className?: string }) {
  const t = useTranslations("common.verdict");
  const Icon = ICON[verdict] ?? CircleAlert;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold leading-none",
        size === "lg" && "px-4 py-2.5 text-lg",
        size === "md" && "px-3 py-1.5 text-sm",
        size === "sm" && "px-2.5 py-1 text-xs",
        STYLE[verdict] ?? STYLE.no_record,
        className,
      )}
    >
      <Icon className={size === "lg" ? "size-5" : "size-4"} aria-hidden />
      {t(verdict)}
    </span>
  );
}
