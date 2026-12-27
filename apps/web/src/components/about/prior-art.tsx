"use client";

import { ArrowUpRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Section, GREEN_TEXT } from "@/components/about/section";
import { cn } from "@/lib/utils";

// Links from docs/SOURCES.md.
const WORKS = [
  { key: "toreini", url: "https://eprints.whiterose.ac.uk/id/eprint/116192/" },
  { key: "patent", url: "https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11210495" },
  { key: "survey", url: "https://arxiv.org/pdf/1910.08993" },
  { key: "silk", url: "https://www.nature.com/articles/s41467-021-27278-5" },
] as const;

const OURS = ["workflow", "clone", "radar", "regularity"] as const;

export function PriorArt() {
  const t = useTranslations("about.priorArt");
  return (
    <Section id="prior-art" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {WORKS.map((w) => (
          <li key={w.key} className="glass flex flex-col rounded-3xl p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t(`items.${w.key}.meta`)}</p>
            <h3 className="mt-1.5 text-[17px] font-semibold leading-snug" lang="en">
              {t(`items.${w.key}.title`)}
            </h3>
            <p className="mt-1.5 flex-1 text-sm text-foreground/80">{t(`items.${w.key}.body`)}</p>
            <a
              href={w.url}
              target="_blank"
              rel="noreferrer"
              className={cn("mt-3 inline-flex items-center gap-1 self-start rounded text-sm font-medium underline-offset-4 hover:underline", GREEN_TEXT)}
            >
              {t("open")} <span className="sr-only">: {t(`items.${w.key}.title`)}</span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-3xl border border-leaf/40 bg-leaf/10 p-5 sm:p-6">
        <h3 className="text-lg font-semibold">{t("oursTitle")}</h3>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {OURS.map((k) => (
            <li key={k} className="flex gap-2.5 text-[15px]">
              <Plus className={cn("mt-1 size-4 shrink-0", GREEN_TEXT)} aria-hidden />
              <span>{t(`ours.${k}`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
