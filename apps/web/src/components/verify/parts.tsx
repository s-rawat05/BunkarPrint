"use client";

import { AlertTriangle, ChevronDown, Info, RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type HTMLAttributes, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { isWarningReason, localizeReason } from "./reasons";

/** A frosted card inside the page column. */
export function Card({
  className,
  children,
  as: Tag = "section",
  ...rest
}: { children: ReactNode; as?: "section" | "div" | "aside" } & HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn("glass rounded-3xl p-5 shadow-[0_12px_40px_-24px_rgb(15_35_25/0.45)] sm:p-6", className)} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionTitle({ children, aside, id, className }: { children: ReactNode; aside?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-center justify-between gap-2", className)}>
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {children}
      </h2>
      {aside}
    </div>
  );
}

/** Big numeral with a small unit on the same baseline. */
export function BigNumber({ value, unit, className }: { value: ReactNode; unit?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)}>
      <span className="num text-[44px] font-semibold leading-none tracking-tight sm:text-[52px]">{value}</span>
      {unit && <span className="text-base font-medium text-muted-foreground">{unit}</span>}
    </span>
  );
}

/** Label / value row used in fact lists. */
export function Fact({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

/** Accessible disclosure (button + region) with a height animation. */
export function Disclosure({
  label,
  openLabel,
  children,
  defaultOpen = false,
  className,
  buttonClassName,
}: {
  label: ReactNode;
  openLabel?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const reduce = useReducedMotion();
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "glass-strong flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left text-sm font-semibold transition hover:bg-white/80 dark:hover:bg-white/15",
          buttonClassName,
        )}
      >
        <span>{open && openLabel ? openLabel : label}</span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            key="body"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Server `reasons`, verbatim in English, translated in Hindi when known. Warnings get an amber icon. */
export function ReasonList({ reasons, className }: { reasons: string[]; className?: string }) {
  const t = useTranslations("verify.reasons");
  const locale = useLocale();
  if (!reasons.length) return null;
  return (
    <ul className={cn("space-y-2", className)}>
      {reasons.map((r, i) => {
        const warn = isWarningReason(r);
        const text = localizeReason(r, locale, (k, v) => t(k, v), (k) => t.has(k));
        return (
          <li
            key={i}
            className={cn(
              "flex gap-2.5 rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug",
              warn ? "border border-warning/50 bg-warning/15 text-amber-950 dark:text-amber-100" : "bg-white/55 dark:bg-white/6",
            )}
          >
            {warn ? (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-warning" aria-hidden />
            ) : (
              <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <span>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function ErrorCard({ title, message, onRetry, children }: { title: ReactNode; message?: ReactNode; onRetry?: () => void; children?: ReactNode }) {
  const tc = useTranslations("common.actions");
  return (
    <Card className="border-danger/30" role="alert">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-danger/12 text-danger">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {message && <p className="text-[15px] text-muted-foreground">{message}</p>}
        </div>
      </div>
      {(onRetry || children) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry} className="lime-cta inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold">
              <RotateCcw className="size-4" aria-hidden /> {tc("retry")}
            </button>
          )}
          {children}
        </div>
      )}
    </Card>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-2xl", className)} aria-hidden />;
}

/** Page-level loading placeholder: a hero and two cards. */
export function PageSkeleton() {
  const t = useTranslations("common.actions");
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div className="glass-panel space-y-4 p-6">
        <SkeletonBlock className="h-4 w-32" />
        <SkeletonBlock className="h-12 w-3/4" />
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="h-4 w-2/3" />
      </div>
      <div className="glass space-y-3 rounded-3xl p-6">
        <SkeletonBlock className="h-5 w-40" />
        <SkeletonBlock className="aspect-[16/9] w-full" />
      </div>
      <div className="glass space-y-3 rounded-3xl p-6">
        <SkeletonBlock className="h-5 w-28" />
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="h-4 w-5/6" />
      </div>
    </div>
  );
}

/** Lime pill link/button classes shared by the CTAs. */
export const LIME_BTN =
  "lime-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition hover:brightness-[1.03] active:translate-y-px";
export const GLASS_BTN =
  "glass-strong inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold text-foreground/90 transition hover:bg-white/85 hover:text-foreground dark:hover:bg-white/15";

/**
 * Fallback for the dynamic routes (/v/[pieceId], /result/[id]). The shared SiteHeader reads
 * usePathname(), which suspends on dynamic routes under Cache Components, so these pages wrap the
 * whole PageShell in Suspense; this placeholder mirrors the header + narrow column to avoid shift.
 */
export function RouteFallback() {
  return (
    <>
      <div className="px-3 pt-3 sm:px-6" aria-hidden>
        <div className="glass-strong mx-auto h-[52px] max-w-6xl rounded-full shadow-sm" />
        <div className="mx-auto mt-2 h-9 max-w-6xl md:hidden" />
      </div>
      <main className="mx-auto w-full max-w-xl px-4 pt-6 sm:px-6">
        <PageSkeleton />
      </main>
    </>
  );
}
