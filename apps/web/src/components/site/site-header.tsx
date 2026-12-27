"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutDashboard, ScanLine } from "lucide-react";
import { Suspense } from "react";

import { LogoTile } from "@/components/brand/logo";
import { LocaleToggle, ThemePair } from "@/components/site/toggles";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string };

/** Nav links with the active one highlighted. `usePathname` suspends on dynamic routes under Cache
 * Components, so this lives in its own Suspense boundary (fallback = the same links, unhighlighted). */
function NavLinks({ links, variant, active = true }: { links: NavItem[]; variant: "desktop" | "mobile"; active?: boolean }) {
  return active ? <ActiveNavLinks links={links} variant={variant} /> : <PlainNavLinks links={links} variant={variant} path="" />;
}

function ActiveNavLinks({ links, variant }: { links: NavItem[]; variant: "desktop" | "mobile" }) {
  const path = usePathname();
  return <PlainNavLinks links={links} variant={variant} path={path} />;
}

function PlainNavLinks({ links, variant, path }: { links: NavItem[]; variant: "desktop" | "mobile"; path: string }) {
  return (
    <>
      {links.map((l) => {
        const on = !!path && path.startsWith(l.href);
        return variant === "desktop" ? (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={cn("rounded-full px-3.5 py-2 text-sm font-medium text-foreground/70 transition hover:text-foreground", on && "bg-white/70 text-foreground dark:bg-white/10")}
          >
            {l.label}
          </Link>
        ) : (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={cn("glass shrink-0 rounded-full px-3.5 py-2 text-sm font-medium text-foreground/75", on && "bg-white/80 text-foreground dark:bg-white/15")}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}

export function SiteHeader() {
  const t = useTranslations("common");
  const links: NavItem[] = [
    { href: "/verify", label: t("nav.verify") },
    { href: "/lab", label: t("nav.lab") },
    { href: "/about", label: t("nav.about") },
  ];
  const mobileLinks = [...links, { href: "/console", label: t("nav.console") }];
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
          <Suspense fallback={<NavLinks links={links} variant="desktop" active={false} />}>
            <NavLinks links={links} variant="desktop" />
          </Suspense>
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
      <nav className="mx-auto mt-2 flex max-w-6xl gap-1 overflow-x-auto px-1 pr-8 [mask-image:linear-gradient(to_right,#000_82%,transparent)] md:hidden" aria-label="Main (mobile)">
        <Suspense fallback={<NavLinks links={mobileLinks} variant="mobile" active={false} />}>
          <NavLinks links={mobileLinks} variant="mobile" />
        </Suspense>
      </nav>
    </header>
  );
}
