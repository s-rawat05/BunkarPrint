"use client";

import { ArrowUpRight, Quote } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Section, GREEN_TEXT } from "@/components/about/section";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// Verbatim quotes and sources from docs/SOURCES.md (checked against the original pages).
// Quotes stay in the original English in every locale; only the framing is translated.
const WIRE = {
  outlet: "The Wire",
  author: "Sabah Gurmat",
  date: "2023-11-21",
  url: "https://thewire.in/politics/rights/varanasi-muslim-silk-weavers-mechanisation-communalism",
};
const HERALD = {
  outlet: "National Herald",
  author: "Himanhshu Upadhyay",
  date: "2021-10-18",
  url: "https://www.nationalheraldindia.com/amp/story/india/attack-on-traditional-skill-varanasi-weavers-stare-at-a-dead-end",
};
const TERI = {
  outlet: "TERI (reprinted from Hindu Business Line)",
  author: null,
  date: "2012-12-21",
  url: "https://www.teriin.org/opinion/restore-glory-banarasi-sari",
};

const FACTS = [
  { key: "share", quote: "barely 25% of the industry has handloom weavers now", src: WIRE },
  { key: "speed", quote: "Where we need 10 days to make one sari by hand, they can make 3-4 saris in just one day using the machine", src: WIRE },
  { key: "apart", quote: "Most people cannot tell the products apart", src: WIRE },
  { key: "price", quote: "A genuine Banarasi silk Sari woven on a handloom, they point out, would cost four to five times more.", src: HERALD },
  {
    key: "imitation",
    quote: "Most powerloom owners have been producing cheap imitation products in large numbers … with computerised designs",
    src: TERI,
  },
] as const;

export function ProblemSection() {
  const t = useTranslations("about.problem");
  const locale = useLocale();
  return (
    <Section id="problem" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
        {FACTS.map((f, i) => {
          const figure = t(`facts.${f.key}.figure`);
          return (
            <li key={f.key} className={cn("glass flex flex-col rounded-3xl p-5", i < 2 ? "lg:col-span-3" : "lg:col-span-2")}>
              {figure && (
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-5xl font-semibold tracking-tight">{figure}</span>
                  <span className="text-base text-muted-foreground">{t(`facts.${f.key}.unit`)}</span>
                </p>
              )}
              <p className={cn("text-[15px] font-medium", figure && "mt-2")}>{t(`facts.${f.key}.claim`)}</p>
              <blockquote cite={f.src.url} lang="en" className="mt-3 flex gap-2 text-sm text-foreground/80">
                <Quote className={cn("mt-0.5 size-4 shrink-0", GREEN_TEXT)} aria-hidden />
                <p className="italic">“{f.quote}”</p>
              </blockquote>
              <p className="mt-auto pt-4 text-xs text-muted-foreground">
                <span className="font-medium text-foreground/80">{t(`facts.${f.key}.who`)}</span>
                {" · "}
                {f.src.author ? `${f.src.author}, ` : ""}
                <cite className="not-italic">{f.src.outlet}</cite>, {formatDate(f.src.date, locale)}
              </p>
              <a
                href={f.src.url}
                target="_blank"
                rel="noreferrer"
                className={cn("mt-2 inline-flex items-center gap-1 self-start rounded text-sm font-medium underline-offset-4 hover:underline", GREEN_TEXT)}
              >
                {t("readSource")} <span className="sr-only">: {f.src.outlet}</span>
                <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">{t("estimateNote")}</p>
    </Section>
  );
}
