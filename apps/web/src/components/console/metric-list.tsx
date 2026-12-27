"use client";

import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";

import { CountUp } from "@/components/bp/count-up";
import type { Dashboard } from "@/lib/types";

interface Metric {
  label: string;
  caption: string;
  value: number | null;
  unit?: string;
  format?: (n: number) => string;
  tone?: "danger";
}

export function MetricList({ dashboard }: { dashboard: Dashboard }) {
  const t = useTranslations("console.overview.metrics");
  const reduce = useReducedMotion();
  const m = dashboard.metrics;
  const metrics: Metric[] = [
    { label: t("pieces"), caption: t("piecesCaption", { drafts: m.pieces_draft }), value: m.pieces_registered },
    { label: t("today"), caption: t("todayCaption"), value: m.verifications_today },
    {
      label: t("rate"),
      caption: m.authentic_rate_30d === null ? t("rateEmpty") : t("rateCaption"),
      value: m.authentic_rate_30d === null ? null : Math.round(m.authentic_rate_30d * 100),
      unit: "%",
    },
    { label: t("alerts"), caption: t("alertsCaption"), value: m.clone_alerts_open, tone: m.clone_alerts_open > 0 ? "danger" : undefined },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:grid-cols-1">
      {metrics.map((mt, i) => (
        <motion.div
          key={mt.label}
          initial={reduce ? false : { opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 + i * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="border-b border-hairline py-3.5 last:border-b-0 lg:py-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-[13px] text-muted-foreground">{mt.label}</dt>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-muted-foreground">
              <span className={`size-1.5 rounded-full ${mt.tone === "danger" ? "bg-danger" : "bg-leaf"}`} aria-hidden />
              {mt.caption}
            </span>
          </div>
          <dd className={`mt-1 flex items-baseline gap-1.5 ${mt.tone === "danger" ? "text-danger" : ""}`}>
            <CountUp value={mt.value} delay={0.2 + i * 0.06} className="num text-[44px] font-medium leading-none xl:text-[50px]" startOnMount />
            {mt.unit && <span className="text-[15px] text-muted-foreground">{mt.unit}</span>}
          </dd>
        </motion.div>
      ))}
    </dl>
  );
}
