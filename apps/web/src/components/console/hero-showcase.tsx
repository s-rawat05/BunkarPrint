"use client";

import { CalendarDays, ScanLine, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { SampleBadge } from "@/components/bp/badges";
import { formatInt } from "@/lib/format";
import hero from "../../../public/img/hero.png";
import anchors from "../../../public/img/hero.json";

export interface HeroData {
  pieceId: string;
  title: string;
  keypoints: number | null;
  daysOnLoom: number | null;
  weaverName: string;
  cluster: string | null;
  sampleProfile: boolean;
}

interface Chip {
  key: string;
  icon: ReactNode;
  value: ReactNode;
  caption: ReactNode;
  /** chip position (fraction of the stage) and the anchor it points to (fraction of the image) */
  pos: [number, number];
  anchor: [number, number];
}

/** The centre hero: a cut-out of tagged cloth with callout chips joined by thin leader lines. */
export function HeroShowcase({ data, zoom = false }: { data: HeroData | null; zoom?: boolean }) {
  const t = useTranslations("console.overview.hero");
  const tu = useTranslations("common.units");
  const reduce = useReducedMotion();
  const a = anchors as unknown as Record<"window" | "fold" | "border", [number, number]>;

  const chips: Chip[] = data
    ? [
        {
          key: "features",
          icon: <ScanLine className="size-4" aria-hidden />,
          value: data.keypoints !== null ? formatInt(data.keypoints) : "—",
          caption: t("features"),
          pos: [0.86, 0.2],
          anchor: a.window,
        },
        {
          key: "days",
          icon: <CalendarDays className="size-4" aria-hidden />,
          value: data.daysOnLoom !== null ? `${formatInt(data.daysOnLoom)} ${tu("days")}` : "—",
          caption: t("days"),
          pos: [0.06, 0.36],
          anchor: a.fold,
        },
        {
          key: "weaver",
          icon: <UserRound className="size-4" aria-hidden />,
          value: data.sampleProfile ? <SampleBadge profile className="px-2 py-0.5" /> : data.weaverName,
          caption: data.cluster ? t("weaver", { cluster: data.cluster }) : data.weaverName,
          pos: [0.7, 0.9],
          anchor: a.border,
        },
      ]
    : [];

  // The image occupies a centred square-ish box; anchors are fractions of the image.
  const IMG = { x: 0.14, y: 0.04, w: 0.72, h: 0.88 };
  const toStage = ([x, y]: [number, number]): [number, number] => [IMG.x + x * IMG.w, IMG.y + y * IMG.h];

  return (
    <div className="relative mx-auto aspect-[1/1.02] w-full max-w-[640px]" aria-label={data ? data.title : t("noPiece")}>
      <motion.div
        className="absolute"
        style={{ left: `${IMG.x * 100}%`, top: `${IMG.y * 100}%`, width: `${IMG.w * 100}%`, height: `${IMG.h * 100}%` }}
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: zoom ? 1.07 : 1, transformOrigin: `${a.window[0] * 100}% ${a.window[1] * 100}%` }}
        transition={{ delay: zoom ? 0 : 0.35, duration: zoom ? 0.6 : 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        <Image src={hero} alt={t("alt")} fill priority sizes="(min-width: 1280px) 520px, 80vw" className="object-contain drop-shadow-[0_30px_40px_rgba(30,40,30,0.25)]" />
      </motion.div>

      {data && (
        <svg className="pointer-events-none absolute inset-0 hidden size-full overflow-visible sm:block" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {chips.map((c, i) => {
            const [ax, ay] = toStage(c.anchor);
            const [cx, cy] = c.pos;
            return (
              <g key={c.key}>
                <motion.path
                  d={`M ${cx * 100} ${cy * 100} L ${ax * 100} ${cy * 100} L ${ax * 100} ${ay * 100}`}
                  fill="none"
                  stroke="currentColor"
                  className="text-ink/45 dark:text-white/45"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.85 + i * 0.12, duration: 0.6, ease: "easeInOut" }}
                />
              </g>
            );
          })}
        </svg>
      )}
      {data &&
        chips.map((c, i) => {
          const [ax, ay] = toStage(c.anchor);
          return (
            <motion.span
              key={`dot-${c.key}`}
              className="absolute hidden size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-leaf ring-4 ring-leaf/25 sm:block"
              style={{ left: `${ax * 100}%`, top: `${ay * 100}%` }}
              initial={reduce ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 1.35 + i * 0.12, type: "spring", stiffness: 400, damping: 18 }}
              aria-hidden
            />
          );
        })}
      {data &&
        chips.map((c, i) => (
          <motion.div
            key={c.key}
            className="glass-strong absolute hidden -translate-x-1/2 -translate-y-1/2 items-center gap-2.5 rounded-2xl py-2 pl-2 pr-3.5 shadow-[0_10px_30px_-12px_rgba(20,40,20,0.35)] sm:flex"
            style={{ left: `${c.pos[0] * 100}%`, top: `${c.pos[1] * 100}%` }}
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.8 + i * 0.12, type: "spring", stiffness: 380, damping: 22 }}
          >
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-leaf text-white">{c.icon}</span>
            <span className="leading-tight">
              <span className="block whitespace-nowrap text-[15px] font-semibold num">{c.value}</span>
              <span className="block whitespace-nowrap text-[12px] text-muted-foreground">{c.caption}</span>
            </span>
          </motion.div>
        ))}

      {data && (
        <ul className="absolute inset-x-0 bottom-6 flex flex-wrap justify-center gap-2 sm:hidden">
          {chips.map((c) => (
            <li key={`m-${c.key}`} className="glass-strong flex items-center gap-2 rounded-2xl py-1.5 pl-1.5 pr-3">
              <span className="inline-flex size-7 items-center justify-center rounded-lg bg-leaf text-white">{c.icon}</span>
              <span className="leading-tight">
                <span className="block text-[13px] font-semibold num">{c.value}</span>
                <span className="block text-[11px] text-muted-foreground">{c.caption}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {data ? (
        <Link
          href={`/console/pieces/${data.pieceId}`}
          className="absolute bottom-0 left-0 translate-y-3 whitespace-nowrap rounded-full px-1 py-1 text-[12px] text-muted-foreground hover:text-foreground"
        >
          {data.pieceId} · {data.title} · <span className="italic">{t("illustration")}</span>
        </Link>
      ) : (
        <p className="absolute inset-x-0 bottom-6 text-center text-sm text-muted-foreground">{t("noPiece")}</p>
      )}
    </div>
  );
}
