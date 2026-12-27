"use client";

import { Clock, RotateCcw, TriangleAlert, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";

import { API_CONFIGURED, ApiError, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

export type ErrorKind = "rate" | "offline" | "other";

export function errorKind(err: unknown): ErrorKind {
  if (err instanceof ApiError && err.status === 429) return "rate";
  if (err instanceof ApiError && err.status === 0) return "offline";
  return "other";
}

/** A calm, specific error card: rate limit (429), server unreachable, or the server's own message. */
export function LabError({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const t = useTranslations("lab.errors");
  const tc = useTranslations("common.actions");
  const terr = useTranslations("common.errors");
  const kind = errorKind(error);
  const Icon = kind === "rate" ? Clock : kind === "offline" ? WifiOff : TriangleAlert;
  const message = kind === "rate" ? t("rateLimited") : kind === "offline" ? (API_CONFIGURED ? t("offline") : terr("notConnected")) : errorMessage(error);
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center",
        kind === "rate" ? "border-warning/50 bg-warning/10" : "border-danger/35 bg-danger/8",
        className,
      )}
    >
      <Icon className={cn("size-5 shrink-0", kind === "rate" ? "text-[#7a4f00] dark:text-warning" : "text-[#a3242a] dark:text-[#ff9a9d]")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t("title")}</p>
        <p className="text-sm text-foreground/80">{message}</p>
      </div>
      {onRetry && kind !== "rate" && (
        <button
          type="button"
          onClick={onRetry}
          className="glass inline-flex h-10 items-center gap-1.5 self-start rounded-full px-4 text-sm font-medium hover:bg-white/80 dark:hover:bg-white/10 sm:self-center"
        >
          <RotateCcw className="size-4" aria-hidden /> {tc("retry")}
        </button>
      )}
    </div>
  );
}
