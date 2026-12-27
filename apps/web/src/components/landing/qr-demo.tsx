"use client";

import { CheckCircle2, QrCode, RotateCcw, XCircle } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

/** Deterministic pseudo-random numbers so server and client render the same SVG. */
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A small woven swatch. `irregular` = hand-woven wander; otherwise machine-perfect. */
function Swatch({ irregular, hue, seed, label }: { irregular: boolean; hue: string; seed: number; label: string }) {
  const lines = useMemo(() => {
    const r = rand(seed);
    const out: { x1: number; y1: number; x2: number; y2: number; w: number; o: number; v: boolean }[] = [];
    for (let i = 0; i < 26; i++) {
      const x = 4 + i * 6 + (irregular ? (r() - 0.5) * 2.2 : 0);
      const wob = irregular ? (r() - 0.5) * 3 : 0;
      out.push({ x1: x, y1: 0, x2: x + wob, y2: 160, w: irregular ? 2.2 + r() * 1.6 : 2.6, o: irregular ? 0.45 + r() * 0.4 : 0.6, v: true });
    }
    for (let j = 0; j < 26; j++) {
      const y = 4 + j * 6 + (irregular ? (r() - 0.5) * 2.2 : 0);
      const wob = irregular ? (r() - 0.5) * 3 : 0;
      out.push({ x1: 0, y1: y, x2: 160, y2: y + wob, w: irregular ? 2 + r() * 1.6 : 2.6, o: irregular ? 0.35 + r() * 0.4 : 0.5, v: false });
    }
    return out;
  }, [irregular, seed]);
  return (
    <svg viewBox="0 0 160 160" className="size-full" role="img" aria-label={label}>
      <rect width="160" height="160" fill={hue} />
      {lines.map((l, i) => (
        <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.v ? "#f3d27a" : "#000"} strokeOpacity={l.v ? l.o * 0.55 : l.o * 0.35} strokeWidth={l.w} />
      ))}
    </svg>
  );
}

function MiniTag() {
  return (
    <div className="flex h-[92px] w-[60px] flex-col items-center rounded-md bg-white p-1.5 shadow-lg ring-1 ring-black/10">
      <QrCode className="size-7 text-[#111418]" aria-hidden />
      <div className="mt-1.5 size-7 rounded-[3px] border border-dashed border-black/40 bg-transparent" />
      <span className="mt-1 font-mono text-[6px] text-[#111418]">BP-7K3Q9X</span>
    </div>
  );
}

/** Tag copied from genuine cloth onto a fake: the QR still scans, BunkarPrint says MISMATCH. */
export function QrDemo() {
  const t = useTranslations("landing.qr");
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [run, setRun] = useState(0);
  const play = inView || !!reduce;
  const d = (s: number) => (reduce ? 0 : s);

  return (
    <div ref={ref} className="glass-panel overflow-hidden p-5 sm:p-8" aria-labelledby="qr-title">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <h2 id="qr-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-muted-foreground">{t("lead")}</p>
          <button type="button" onClick={() => setRun((r) => r + 1)} className="glass mt-5 inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium">
            <RotateCcw className="size-4" aria-hidden /> {t("replay")}
          </button>
        </div>
        <div key={run} className="grid grid-cols-2 gap-4 sm:gap-6">
          {[
            { irregular: true, hue: "#7a1f2b", seed: 7, label: t("genuine") },
            { irregular: false, hue: "#8a2a36", seed: 3, label: t("fake") },
          ].map((s, i) => (
            <div key={s.label} className="space-y-2">
              <div className="relative aspect-square overflow-visible rounded-2xl">
                <div className="absolute inset-0 overflow-hidden rounded-2xl shadow-inner">
                  <Swatch {...s} />
                </div>
                {i === 0 ? (
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                    <MiniTag />
                  </div>
                ) : (
                  <motion.div
                    className="absolute left-1/2 top-1/2"
                    initial={reduce ? { x: "-50%", y: "-50%", opacity: 1 } : { x: "-160%", y: "-50%", opacity: 0, rotate: -12 }}
                    animate={play ? { x: "-50%", y: "-50%", opacity: 1, rotate: 0 } : {}}
                    transition={{ delay: d(0.6), duration: d(1.1), ease: [0.16, 1, 0.3, 1] }}
                  >
                    <MiniTag />
                  </motion.div>
                )}
              </div>
              <p className="text-center text-sm font-medium">{s.label}</p>
            </div>
          ))}
          <motion.p
            className="col-span-2 -mt-1 text-center text-[13px] text-muted-foreground"
            initial={reduce ? false : { opacity: 0 }}
            animate={play ? { opacity: 1 } : {}}
            transition={{ delay: d(0.6) }}
          >
            {t("copying")} →
          </motion.p>
          <motion.div
            className="glass-strong col-span-2 flex items-center gap-3 rounded-2xl p-3.5 sm:col-span-1"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={play ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: d(1.9), duration: 0.4 }}
          >
            <CheckCircle2 className="size-6 shrink-0 text-foreground/50" aria-hidden />
            <div>
              <p className="text-[12px] text-muted-foreground">{t("qrOnly")}</p>
              <p className="font-medium">{t("qrSays")}</p>
            </div>
          </motion.div>
          <motion.div
            className="col-span-2 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-3.5 sm:col-span-1"
            initial={reduce ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={play ? { opacity: 1, y: 0, scale: 1 } : {}}
            transition={{ delay: d(2.5), duration: 0.45, type: "spring", stiffness: 300, damping: 20 }}
            role="status"
          >
            <XCircle className="size-6 shrink-0 text-danger" aria-hidden />
            <div>
              <p className="font-semibold text-danger">{t("bpSays")}</p>
              <p className="text-[12px] text-foreground/75">{t("bpDetail")}</p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
