"use client";

import { ArrowRight, Camera, ExternalLink, FlaskConical, LayoutDashboard, Quote, Radar, ScanLine, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { LiveStats } from "@/components/landing/live-stats";
import { QrDemo } from "@/components/landing/qr-demo";
import { PageShell } from "@/components/site/page-shell";
import hero from "../../../public/img/hero.png";
import anchors from "../../../public/img/hero.json";

const SOURCES = {
  wire: "https://thewire.in/politics/rights/varanasi-muslim-silk-weavers-mechanisation-communalism",
  herald: "https://www.nationalheraldindia.com/amp/story/india/attack-on-traditional-skill-varanasi-weavers-stare-at-a-dead-end",
  teri: "https://www.teriin.org/opinion/restore-glory-banarasi-sari",
};

function ScanMagnifier() {
  const t = useTranslations("landing.hero");
  const reduce = useReducedMotion();
  const [wx, wy] = anchors.window as [number, number];
  // illustrative keypoints (fixed, not real measurements)
  const dots = [
    [22, 30], [58, 18], [71, 64], [35, 72], [48, 44], [80, 32], [15, 55], [62, 84], [28, 14], [86, 78], [42, 88], [66, 40],
  ];
  return (
    <div className="glass-strong absolute -bottom-4 -left-2 w-44 rounded-3xl p-2.5 shadow-xl sm:left-4 sm:w-52">
      <div
        className="relative aspect-square overflow-hidden rounded-2xl"
        style={{ backgroundImage: `url(${hero.src})`, backgroundSize: "1250%", backgroundPosition: `${wx * 100}% ${wy * 100}%` }}
        aria-hidden
      >
        {!reduce && (
          <motion.div
            className="absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-lime/50 to-transparent"
            animate={{ top: ["-20%", "100%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
          />
        )}
        {dots.map(([x, y], i) => (
          <motion.span
            key={i}
            className="absolute size-1.5 rounded-full bg-lime ring-2 ring-leaf/60"
            style={{ left: `${x}%`, top: `${y}%` }}
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 1 + i * 0.12, type: "spring" }}
          />
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium">
        <ScanLine className="size-3.5 text-leaf" aria-hidden /> {t("scanLabel")}
      </p>
    </div>
  );
}

function Hero() {
  const t = useTranslations("landing.hero");
  const reduce = useReducedMotion();
  return (
    <section className="glass-panel relative overflow-hidden px-5 py-8 sm:px-10 sm:py-12">
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <motion.p initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-[13px] font-medium uppercase tracking-[0.14em] text-leaf-deep dark:text-lime">
            {t("eyebrow")}
          </motion.p>
          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3 text-[40px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[56px] lg:text-[64px]"
          >
            {t("title")}
          </motion.h1>
          <motion.p initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground">
            {t("subtitle")}
          </motion.p>
          <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mt-7 flex flex-wrap gap-3">
            <Link href="/verify" className="lime-cta inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold">
              <ScanLine className="size-5" aria-hidden /> {t("ctaVerify")}
            </Link>
            <Link href="/lab" className="glass-strong inline-flex h-12 items-center gap-2 rounded-full px-6 font-medium">
              <FlaskConical className="size-5" aria-hidden /> {t("ctaLab")}
            </Link>
            <Link href="/console" className="inline-flex h-12 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground">
              <LayoutDashboard className="size-4" aria-hidden /> {t("ctaConsole")}
            </Link>
          </motion.div>
        </div>
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto w-full max-w-[460px]"
        >
          <Image src={hero} alt={t("illustration")} priority sizes="(min-width: 1024px) 460px, 90vw" className="h-auto w-full drop-shadow-[0_30px_40px_rgba(30,40,30,0.3)]" />
          <ScanMagnifier />
          <span className="absolute right-2 top-2 rounded-full bg-black/40 px-2 py-0.5 text-[11px] text-white">{t("illustration")}</span>
        </motion.div>
      </div>
    </section>
  );
}

function Problem() {
  const t = useTranslations("landing.problem");
  const facts = [
    { key: "share", href: SOURCES.wire },
    { key: "speed", href: SOURCES.wire },
    { key: "price", href: SOURCES.herald },
    { key: "copies", href: SOURCES.teri },
  ] as const;
  return (
    <section aria-labelledby="problem-title" className="glass-panel space-y-5 p-5 sm:p-8">
      <div className="max-w-2xl">
        <h2 id="problem-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("title")}
        </h2>
        <p className="mt-2 text-[17px] text-foreground/75">{t("lead")}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map((f, i) => (
          <motion.li
            key={f.key}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07 }}
            className="glass-strong flex flex-col rounded-3xl p-5"
          >
            <p className="text-[34px] font-semibold leading-tight tracking-tight">{t(`facts.${f.key}.value`)}</p>
            <p className="mt-1 flex-1 text-[15px]">{t(`facts.${f.key}.label`)}</p>
            <a href={f.href} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-start gap-1.5 text-[12px] text-muted-foreground hover:text-foreground">
              <ExternalLink className="mt-0.5 size-3 shrink-0" aria-hidden />
              <span>
                {t("source")}: {t(`facts.${f.key}.who`)}
              </span>
            </a>
          </motion.li>
        ))}
      </ul>
      <p className="flex items-start gap-2 text-[15px] italic text-foreground/70">
        <Quote className="mt-0.5 size-4 shrink-0 text-zari" aria-hidden />
        <a href={SOURCES.wire} target="_blank" rel="noreferrer" className="hover:text-foreground">
          {t("tellApart")}
        </a>
      </p>
    </section>
  );
}

function HowItWorks() {
  const t = useTranslations("landing.how");
  const steps = [
    { key: "enrol", icon: Camera },
    { key: "verify", icon: ShieldCheck },
    { key: "radar", icon: Radar },
  ] as const;
  return (
    <section aria-labelledby="how-title" className="glass-panel space-y-5 p-5 sm:p-8">
      <h2 id="how-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map(({ key, icon: Icon }, i) => (
          <motion.li
            key={key}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="glass-strong relative rounded-3xl p-6"
          >
            <span className="absolute right-5 top-4 text-[56px] font-semibold leading-none text-foreground/[0.06]" aria-hidden>
              {i + 1}
            </span>
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-leaf text-white">
              <Icon className="size-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-xl font-semibold">{t(`steps.${key}.title`)}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{t(`steps.${key}.body`)}</p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

function FinalCta() {
  const t = useTranslations("landing.cta");
  const th = useTranslations("landing.hero");
  return (
    <section className="glass-panel flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
      <div className="max-w-xl">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h2>
        <p className="mt-2 text-muted-foreground">{t("body")}</p>
        <Link href="/about" className="mt-3 inline-block text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {t("accuracy")} <ArrowRight className="inline size-3.5 align-[-2px]" aria-hidden />
        </Link>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/verify" className="lime-cta inline-flex h-12 items-center gap-2 rounded-full px-6 font-semibold">
          <ScanLine className="size-5" aria-hidden /> {th("ctaVerify")}
        </Link>
        <Link href="/lab" className="glass-strong inline-flex h-12 items-center gap-2 rounded-full px-6 font-medium">
          <FlaskConical className="size-5" aria-hidden /> {th("ctaLab")}
        </Link>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <PageShell className="space-y-14 sm:space-y-20">
      <Hero />
      <Problem />
      <QrDemo />
      <HowItWorks />
      <LiveStats />
      <FinalCta />
    </PageShell>
  );
}
