"use client";

import { BellRing, BookOpen, FlaskConical, LayoutGrid, Layers, PlusSquare, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useConsole } from "@/components/console/console-context";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/console", key: "overview", icon: LayoutGrid, exact: true },
  { href: "/console/pieces", key: "pieces", icon: Layers },
  { href: "/console/register", key: "register", icon: PlusSquare },
  { href: "/console/alerts", key: "alerts", icon: BellRing },
  { href: "/lab", key: "lab", icon: FlaskConical },
  { href: "/about", key: "docs", icon: BookOpen },
] as const;

export function isActive(path: string, href: string, exact?: boolean) {
  return exact ? path === href : path === href || path.startsWith(`${href}/`);
}

function initials(name: string) {
  return name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("console");
  const { coop, signOut } = useConsole();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("settings.title")}</DialogTitle>
          <DialogDescription>{t("settings.signOutNote")}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">{t("settings.coop")}</dt>
          <dd className="font-medium">{coop.name}</dd>
          <dt className="text-muted-foreground">{t("settings.district")}</dt>
          <dd>{coop.district}</dd>
          <dt className="text-muted-foreground">{t("settings.gi")}</dt>
          <dd>{coop.gi_authorised_user_no ?? "—"}</dd>
        </dl>
        <button type="button" onClick={signOut} className="glass mt-2 h-11 rounded-full px-4 text-sm font-semibold text-danger hover:bg-danger/10">
          {t("nav.signOut")}
        </button>
      </DialogContent>
    </Dialog>
  );
}

function RailButton({ href, label, active, children, badge }: { href: string; label: string; active: boolean; children: React.ReactNode; badge?: number }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex size-12 items-center justify-center rounded-2xl transition",
        active ? "bg-leaf text-white shadow-[0_8px_20px_-8px_rgb(107_163_74/0.9)]" : "glass text-foreground/70 hover:text-foreground hover:bg-white/80 dark:hover:bg-white/10",
      )}
    >
      {children}
      {!!badge && <span className="absolute right-2 top-2 size-2 rounded-full bg-danger ring-2 ring-white dark:ring-[#0e1712]" aria-hidden />}
    </Link>
  );
}

export function IconRail() {
  const t = useTranslations("console.nav");
  const path = usePathname();
  const { coop, dashboard } = useConsole();
  const [open, setOpen] = useState(false);
  const alerts = dashboard?.metrics.clone_alerts_open ?? 0;
  return (
    <nav aria-label={t("overview")} className="hidden w-[72px] shrink-0 flex-col items-center justify-between py-2 md:flex">
      <div className="glass flex flex-col gap-2 rounded-[22px] p-1.5">
        {NAV.map(({ href, key, icon: Icon, ...rest }) => (
          <RailButton key={href} href={href} label={t(key)} active={isActive(path, href, "exact" in rest)} badge={key === "alerts" ? alerts : undefined}>
            <Icon className="size-5" aria-hidden />
          </RailButton>
        ))}
      </div>
      <div className="flex flex-col items-center gap-2">
        <button type="button" onClick={() => setOpen(true)} aria-label={t("settings")} className="glass inline-flex size-12 items-center justify-center rounded-2xl text-foreground/70 hover:text-foreground">
          <Settings className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`${t("account")}: ${coop.name}`}
          className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-zari/90 to-[#8a6d12] text-sm font-semibold text-white shadow-sm"
        >
          {initials(coop.name) || "BP"}
        </button>
      </div>
      <SettingsDialog open={open} onOpenChange={setOpen} />
    </nav>
  );
}

export function MobileTabBar() {
  const t = useTranslations("console.nav");
  const path = usePathname();
  const { dashboard } = useConsole();
  const alerts = dashboard?.metrics.clone_alerts_open ?? 0;
  return (
    <nav aria-label={t("overview")} className="fixed inset-x-3 bottom-3 z-40 md:hidden">
      <div className="glass-strong flex items-center justify-around rounded-[26px] p-1.5 shadow-lg">
        {NAV.slice(0, 4).map(({ href, key, icon: Icon, ...rest }) => {
          const active = isActive(path, href, "exact" in rest);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[11px] font-medium",
                active ? "bg-leaf text-white" : "text-foreground/70",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {t(key)}
              {key === "alerts" && alerts > 0 && <span className="absolute right-3 top-1.5 size-2 rounded-full bg-danger" aria-hidden />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
