"use client";

import { Info } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { useConsole } from "@/components/console/console-context";
import { HeroShowcase, type HeroData } from "@/components/console/hero-showcase";
import { HourlyChart } from "@/components/console/hourly-chart";
import { MetricList } from "@/components/console/metric-list";
import { RecentPieces } from "@/components/console/piece-cards";
import type { Dashboard, PieceSummary } from "@/lib/types";

function matches(p: PieceSummary, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return false;
  return [p.id, p.title, p.weaver_name, p.weaver_cluster ?? "", p.product_type].some((f) => f.toLowerCase().includes(s));
}

export function OverviewSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr_300px] xl:grid-cols-[270px_1fr_330px]" aria-busy="true" aria-live="polite">
      <div className="space-y-4">
        <div className="skeleton h-14 w-48 rounded-2xl" />
        <div className="skeleton h-4 w-56 rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-20 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton hidden min-h-[460px] rounded-[28px] lg:block" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton h-32 rounded-3xl" />
        ))}
      </div>
      <div className="skeleton h-56 rounded-[26px] lg:col-span-3" />
    </div>
  );
}

export function Overview() {
  const { dashboard, dashboardError, search, refresh, coop } = useConsole();
  const t = useTranslations("console");
  if (!dashboard) {
    return dashboardError ? (
      <p role="alert" className="rounded-2xl bg-danger/10 p-4 text-danger">
        {t("errors.load")} {dashboardError}
      </p>
    ) : (
      <OverviewSkeleton />
    );
  }
  return <OverviewBody dashboard={dashboard} search={search} refresh={refresh} sample={coop.is_demo} />;
}

function OverviewBody({ dashboard, search, refresh, sample }: { dashboard: Dashboard; search: string; refresh: () => Promise<void>; sample: boolean }) {
  const t = useTranslations("console");
  const reduce = useReducedMotion();
  const match = useMemo(() => dashboard.recent_pieces.find((p) => matches(p, search)) ?? null, [dashboard, search]);
  const m = dashboard.metrics;

  const hero: HeroData | null = match
    ? {
        pieceId: match.id,
        title: match.title,
        keypoints: match.keypoints,
        daysOnLoom: match.days_on_loom,
        weaverName: match.weaver_name,
        cluster: match.weaver_cluster,
        sampleProfile: match.sample_profile,
      }
    : dashboard.hero
      ? {
          pieceId: dashboard.hero.piece_id,
          title: dashboard.hero.title,
          keypoints: dashboard.hero.keypoints,
          daysOnLoom: dashboard.hero.days_on_loom,
          weaverName: dashboard.hero.weaver_name,
          cluster: dashboard.hero.weaver_cluster,
          sampleProfile: dashboard.hero.sample_profile,
        }
      : null;

  const subtitle =
    m.pieces_registered + m.pieces_draft === 0
      ? t("overview.subtitleEmpty")
      : m.clone_alerts_open > 0
        ? t("overview.subtitleAlerts", { count: m.clone_alerts_open, week: m.clone_alerts_week })
        : t("overview.subtitleCalm");

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-start gap-6 lg:grid-cols-[240px_1fr_300px] xl:grid-cols-[270px_1fr_330px]">
        <div>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-[44px] font-semibold leading-none tracking-[-0.03em] sm:text-[56px]"
          >
            {t("overview.title")}
          </motion.h1>
          <p className="mt-3 text-[15px] text-muted-foreground" aria-live="polite">
            {subtitle}
          </p>
          <div className="mt-4">
            <MetricList dashboard={dashboard} />
          </div>
        </div>
        <div className="order-first lg:order-none">
          <HeroShowcase data={hero} zoom={!!match} />
          {search && !match && <p className="mt-2 text-center text-sm text-muted-foreground">{t("topbar.noResults", { query: search })}</p>}
        </div>
        <RecentPieces pieces={dashboard.recent_pieces.slice(0, 3)} highlightId={match?.id} onChanged={refresh} />
      </div>
      <HourlyChart dashboard={dashboard} />
      {sample && (
        <p className="flex items-start gap-2 rounded-2xl bg-amber-50/80 px-4 py-3 text-[13px] text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {t("overview.sampleCoop")}
        </p>
      )}
    </div>
  );
}
