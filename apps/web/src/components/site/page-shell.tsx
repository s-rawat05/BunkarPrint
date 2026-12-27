"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site/site-header";
import { API_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

export function SiteFooter() {
  const t = useTranslations("common.footer");
  return (
    <footer className="mx-auto mt-16 max-w-6xl px-4 pb-10 text-sm text-muted-foreground sm:px-6">
      <div className="zari-rule mb-6 h-px w-full opacity-60" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xl space-y-1.5">
          <p className="font-medium text-foreground/80">{t("built")}</p>
          <p>{t("privacy")}</p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <a className="hover:text-foreground" href="https://github.com/s-rawat05/BunkarPrint" target="_blank" rel="noreferrer">
            GitHub · {t("openSource")}
          </a>
          <a className="hover:text-foreground" href={`${API_URL}/docs`} target="_blank" rel="noreferrer">
            {t("apiDocs")}
          </a>
          <Link className="hover:text-foreground" href="/about#credits">
            Credits
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** Public pages: sticky glass header, centred content column, footer. */
export function PageShell({ children, className, narrow = false }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className={cn("mx-auto w-full px-4 pt-6 sm:px-6", narrow ? "max-w-xl" : "max-w-6xl", className)}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
