"use client";

import { FlaskConical, Info, Sparkles, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import type { PieceStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function Pill({ className, icon, children, title }: { className?: string; icon?: ReactNode; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-medium leading-none",
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function SampleBadge({ className, profile = false }: { className?: string; profile?: boolean }) {
  const t = useTranslations("common.badges");
  return (
    <Pill
      className={cn("border-amber-300/70 bg-amber-50/90 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200", className)}
      icon={profile ? <UserRound className="size-3" aria-hidden /> : <Info className="size-3" aria-hidden />}
    >
      {profile ? t("sampleProfile") : t("sample")}
    </Pill>
  );
}

export function SyntheticBadge({ className }: { className?: string }) {
  const t = useTranslations("common.badges");
  return (
    <Pill
      className={cn("border-sky-300/70 bg-sky-50/90 text-sky-900 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-200", className)}
      icon={<Sparkles className="size-3" aria-hidden />}
    >
      {t("synthetic")}
    </Pill>
  );
}

export function ExperimentalBadge({ className }: { className?: string }) {
  const t = useTranslations("common.badges");
  return (
    <Pill
      className={cn("border-violet-300/70 bg-violet-50/90 text-violet-900 dark:border-violet-400/30 dark:bg-violet-400/10 dark:text-violet-200", className)}
      icon={<FlaskConical className="size-3" aria-hidden />}
    >
      {t("experimental")}
    </Pill>
  );
}

const STATUS_STYLE: Record<PieceStatus, string> = {
  draft: "border-black/10 bg-white/70 text-foreground/70 dark:border-white/10 dark:bg-white/5",
  active: "border-leaf/30 bg-leaf/10 text-leaf-deep dark:text-lime",
  flagged: "border-danger/30 bg-danger/10 text-danger",
  revoked: "border-black/15 bg-black/5 text-foreground/60 line-through dark:border-white/15",
};

export function StatusBadge({ status, className }: { status: PieceStatus; className?: string }) {
  const t = useTranslations("common.status");
  return <Pill className={cn(STATUS_STYLE[status], className)}>{t(status)}</Pill>;
}
