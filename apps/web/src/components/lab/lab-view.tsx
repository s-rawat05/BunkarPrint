"use client";

import { Activity, ArrowRight, Clock, FlaskConical, ScanSearch, Sparkles } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { CompareTool } from "@/components/lab/compare-tool";
import { RegularityTool } from "@/components/lab/regularity-tool";
import { SyntheticTool } from "@/components/lab/synthetic-tool";
import { PageShell } from "@/components/site/page-shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TOOLS = ["compare", "regularity", "synthetic"] as const;
type Tool = (typeof TOOLS)[number];
const ICONS = { compare: ScanSearch, regularity: Activity, synthetic: Sparkles } as const;

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

/** `/lab#synthetic` opens that tool directly. */
function useHashTool(): Tool | null {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => "",
  );
  return (TOOLS as readonly string[]).includes(hash) ? (hash as Tool) : null;
}

export function LabView() {
  const t = useTranslations("lab");
  const fromHash = useHashTool();
  const [chosen, setChosen] = useState<Tool | null>(null);
  const tool: Tool = chosen ?? fromHash ?? "compare";

  function select(v: unknown) {
    if (!(TOOLS as readonly string[]).includes(String(v))) return;
    setChosen(v as Tool);
    window.history.replaceState(null, "", `#${v}`);
  }

  return (
    <PageShell>
      <div className="glass-panel overflow-hidden p-5 sm:p-8 lg:p-10">
        <header className="max-w-3xl">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#3b6b27] dark:text-lime">
            <FlaskConical className="size-4" aria-hidden />
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{t("title")}</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-foreground/80">{t("intro")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm text-foreground/80 sm:flex-row sm:flex-wrap sm:gap-x-5">
            <li className="flex items-center gap-1.5">
              <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {t("rateLimit")}
            </li>
            <li className="flex items-center gap-1.5">
              <Sparkles className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              {t("syntheticNote")}
            </li>
            <li>
              <Link
                href="/about#results"
                className="inline-flex items-center gap-1 font-medium text-[#3b6b27] underline-offset-4 hover:underline dark:text-lime"
              >
                {t("seeResults")} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </li>
          </ul>
        </header>

        <Tabs value={tool} onValueChange={select} className="mt-8 gap-6">
          <TabsList
            aria-label={t("tabsLabel")}
            className="glass grid h-auto w-full grid-cols-3 gap-1 rounded-2xl p-1 group-data-horizontal/tabs:h-auto sm:w-fit sm:self-start sm:rounded-full"
          >
            {TOOLS.map((k) => {
              const Icon = ICONS[k];
              return (
                <TabsTrigger
                  key={k}
                  value={k}
                  className="h-auto min-h-11 flex-col gap-1 whitespace-normal rounded-xl px-2 py-2 text-center text-[13px] leading-tight data-active:bg-white data-active:shadow-sm sm:flex-row sm:rounded-full sm:px-4 sm:text-sm dark:data-active:bg-white/15"
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {t(`tabs.${k}`)}
                </TabsTrigger>
              );
            })}
          </TabsList>
          <TabsContent value="compare" keepMounted className="text-base">
            <CompareTool />
          </TabsContent>
          <TabsContent value="regularity" keepMounted className="text-base">
            <RegularityTool />
          </TabsContent>
          <TabsContent value="synthetic" keepMounted className="text-base">
            <SyntheticTool />
          </TabsContent>
        </Tabs>
      </div>
    </PageShell>
  );
}
