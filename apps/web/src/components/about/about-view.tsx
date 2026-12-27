"use client";

import { BookOpenText } from "lucide-react";
import { useTranslations } from "next-intl";

import { Credits } from "@/components/about/credits";
import { Limitations } from "@/components/about/limitations";
import { PipelineDiagram } from "@/components/about/pipeline-diagram";
import { PriorArt } from "@/components/about/prior-art";
import { ProblemSection } from "@/components/about/problem-section";
import { ResultsSection } from "@/components/about/results-section";
import { GREEN_TEXT } from "@/components/about/section";
import { WhyCloth } from "@/components/about/why-cloth";
import { PageShell } from "@/components/site/page-shell";
import { cn } from "@/lib/utils";

const TOC = [
  ["problem", "problem"],
  ["pipeline", "pipeline"],
  ["why-cloth", "whyCloth"],
  ["prior-art", "priorArt"],
  ["results", "results"],
  ["limitations", "limitations"],
  ["credits", "credits"],
] as const;

export function AboutView() {
  const t = useTranslations("about");
  return (
    <PageShell>
      <div className="space-y-5">
        <header className="glass-panel p-5 sm:p-8 lg:p-10">
          <p className={cn("flex items-center gap-2 text-sm font-semibold", GREEN_TEXT)}>
            <BookOpenText className="size-4" aria-hidden />
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 max-w-4xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{t("title")}</h1>
          <p className="mt-3 max-w-3xl text-[17px] leading-relaxed text-foreground/80">{t("intro")}</p>
          <nav aria-label={t("tocLabel")} className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {TOC.map(([id, key]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="glass inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground/85 transition hover:bg-white/80 hover:text-foreground dark:hover:bg-white/10"
                  >
                    {t(`toc.${key}`)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <ProblemSection />
        <PipelineDiagram />
        <WhyCloth />
        <PriorArt />
        <ResultsSection />
        <Limitations />
        <Credits />
      </div>
    </PageShell>
  );
}
