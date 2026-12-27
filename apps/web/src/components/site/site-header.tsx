"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutDashboard, ScanLine } from "lucide-react";

import { LogoTile } from "@/components/brand/logo";
import { LocaleToggle, ThemePair } from "@/components/site/toggles";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const t = useTranslations("common");
  const path = usePathname();
  const links = [
    { href: "/verify", label: t("nav.verify") },
    { href: "/lab", label: t("nav.lab") },
    { href: "/about", label: t("nav.about") },
  ];
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        {t("nav.skip")}
      </a>
      <div className="glass-strong mx-auto flex max-w-6xl items-center gap-2 rounded-full py-1.5 pl-1.5 pr-1.5 shadow-sm sm:gap-3">
        <Link href="/" className="flex items-center gap-2.5 rounded-full pr-2" aria-label={t("brand")}>
          <LogoTile className="size-10" />
          <span className="text-[17px] font-semibold tracking-tight">{t("brand")}</span>
        </Link>
        <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-full px-3.5 py-2 text-sm font-medium text-foreground/70 transition hover:text-foreground",
                path.startsWith(l.href) && "bg-white/70 text-foreground dark:bg-white/10",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/verify" className="lime-cta hidden h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold sm:inline-flex">
            <ScanLine className="size-4" aria-hidden /> {t("actions.verifyPiece")}
          </Link>
          <Link
            href="/console"
            className="glass hidden h-11 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-foreground/80 hover:text-foreground lg:inline-flex"
          >
            <LayoutDashboard className="size-4" aria-hidden /> {t("nav.console")}
          </Link>
          <LocaleToggle compact className="sm:hidden" />
          <LocaleToggle className="hidden sm:inline-flex" />
          <ThemePair className="hidden sm:inline-flex" />
        </div>
      </div>
      <nav className="mx-auto mt-2 flex max-w-6xl gap-1 overflow-x-auto px-1 md:hidden" aria-label="Main (mobile)">
        {[...links, { href: "/console", label: t("nav.console") }].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "glass shrink-0 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/75",
              path.startsWith(l.href) && "bg-white/80 text-foreground dark:bg-white/15",
            )}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
