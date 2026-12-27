"use client";

import { FlaskConical, Radar, ScanLine, ShieldCheck, Timer } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";

import { api, API_CONFIGURED, ApiError, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { VerifyResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CertificatePanel } from "./certificate-panel";
import { MatchPanel } from "./match-panel";
import { Card, ErrorCard, GLASS_BTN, LIME_BTN, PageSkeleton } from "./parts";
import { PieceSummary } from "./piece-bits";
import { RegularityPanel } from "./regularity-panel";
import { cachedResult } from "./result-cache";
import { ShareButton } from "./share-button";
import { formatMs } from "./stages";
import { VerdictHero } from "./verdict-hero";

type Remote = { kind: "loading" } | { kind: "ok"; id: string; res: VerifyResponse } | { kind: "notfound" } | { kind: "error"; offline: boolean; message: string };

export function ResultView() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(String(params.id ?? ""));
  const t = useTranslations("verify.result");
  const tc = useTranslations("common");
  const cached = cachedResult(id);
  const [remote, setRemote] = useState<Remote>({ kind: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (cachedResult(id)) return; // just verified in this tab: already have the full response
    let alive = true;
    api
      .verification(id)
      .then((res) => alive && setRemote({ kind: "ok", id, res }))
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 422)) setRemote({ kind: "notfound" });
        else setRemote({ kind: "error", offline: err instanceof ApiError && err.status === 0, message: errorMessage(err) });
      });
    return () => {
      alive = false;
    };
  }, [id, nonce]);

  const res = cached ?? (remote.kind === "ok" && remote.id === id ? remote.res : null);
  if (res) return <ResultDetails res={res} />;
  if (remote.kind === "notfound")
    return (
      <ErrorCard title={t("notFoundTitle")} message={t("notFoundBody")}>
        <Link href="/verify" className={LIME_BTN}>
          <ScanLine className="size-5" aria-hidden /> {tc("actions.verifyPiece")}
        </Link>
      </ErrorCard>
    );
  if (remote.kind === "error")
    return (
      <ErrorCard
        title={t("loadError")}
        message={remote.offline ? tc(API_CONFIGURED ? "errors.offline" : "errors.notConnected") : remote.message}
        onRetry={() => {
          setRemote({ kind: "loading" });
          setNonce((n) => n + 1);
        }}
      />
    );
  return <PageSkeleton />;
}

function Callout({ tone, icon, children }: { tone: "danger" | "warning" | "good" | "info"; icon: ReactNode; children: ReactNode }) {
  const cls = {
    danger: "border-danger/40 bg-[#fdecec]/90 text-[#7a1418] dark:bg-[#3a1214]/85 dark:text-[#ffd5d6]",
    warning: "border-warning/50 bg-[#fff6e5]/90 text-amber-950 dark:bg-[#3a2a0c]/80 dark:text-amber-100",
    good: "border-leaf/35 bg-[#eef7e8]/90 text-[#24461a] dark:bg-[#16301a]/85 dark:text-[#d6f5c4]",
    info: "border-black/10 bg-white/70 text-foreground/85 dark:border-white/12 dark:bg-white/8",
  }[tone];
  return (
    <div className={cn("flex gap-3 rounded-3xl border p-4 backdrop-blur-xl sm:p-5", cls)}>
      <span className="mt-0.5 shrink-0" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 space-y-1 text-[15px] leading-snug">{children}</div>
    </div>
  );
}

const PIPELINE_ORDER = ["load", "tag", "quality", "preprocess", "features", "lookup", "signature", "match", "regularity", "viz", "store"];

function Timings({ timings }: { timings: Record<string, number> }) {
  const t = useTranslations("verify.result");
  // jsonb does not keep key order: list stages in pipeline order, unknown keys last
  const rank = (k: string) => {
    const i = PIPELINE_ORDER.indexOf(k);
    return i === -1 ? PIPELINE_ORDER.length : i;
  };
  const entries = Object.entries(timings)
    .filter(([k, v]) => k !== "total" && typeof v === "number")
    .sort(([a], [b]) => rank(a) - rank(b));
  const total = typeof timings.total === "number" ? timings.total : entries.reduce((a, [, v]) => a + v, 0);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  if (!entries.length) return null;
  return (
    <Card aria-labelledby="timings-title">
      <h2 id="timings-title" className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Timer className="size-5 text-leaf-deep dark:text-lime" aria-hidden /> {t("timingsTitle")}
      </h2>
      <table className="w-full text-sm">
        <tbody>
          {entries.map(([k, v]) => (
            <tr key={k} className="align-middle">
              <th scope="row" className="w-[45%] py-1.5 pr-3 text-left font-normal text-foreground/80">
                {t.has(`timing.${k}`) ? t(`timing.${k}`) : k}
              </th>
              <td className="py-1.5 pr-3" aria-hidden>
                <div className="h-1.5 rounded-full bg-black/5 dark:bg-white/8">
                  <div className="h-full rounded-full bg-leaf/70" style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
                </div>
              </td>
              <td className="num w-20 py-1.5 text-right text-foreground/80">{formatMs(v)} ms</td>
            </tr>
          ))}
          <tr className="border-t border-black/10 dark:border-white/10">
            <th scope="row" className="pt-2.5 text-left font-semibold">
              {t("timing.total")}
            </th>
            <td />
            <td className="num pt-2.5 text-right font-semibold">{formatMs(total)} ms</td>
          </tr>
        </tbody>
      </table>
    </Card>
  );
}

function ResultDetails({ res }: { res: VerifyResponse }) {
  const t = useTranslations("verify.result");
  const tv = useTranslations("common.verdict");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const pieceId = res.piece_id;
  const retakeHref = pieceId && res.piece ? `/verify?piece=${encodeURIComponent(pieceId)}` : "/verify";
  const radar = res.clone_radar;
  const retake = res.verdict === "inconclusive" || res.verdict === "bad_capture";
  const enter = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay: 0.25 + 0.06 * i, ease: [0.16, 1, 0.3, 1] as const } };

  return (
    <div className="space-y-4">
      <VerdictHero verdict={res.verdict} reasons={res.reasons} pieceId={pieceId} quality={res.quality} retakeHref={retakeHref} />

      {radar?.flagged && (
        <motion.div {...enter(0)} role="alert">
          <Callout tone="danger" icon={<Radar className="size-5" />}>
            <p className="font-semibold">{t("cloneFlagged", { count: radar.mismatch_count })}</p>
            <p className="opacity-90">{t("cloneFlaggedBody")}</p>
          </Callout>
        </motion.div>
      )}
      {res.verdict === "mismatch" && radar && !radar.flagged && (
        <motion.div {...enter(0)}>
          <Callout tone="warning" icon={<Radar className="size-5" />}>
            <p>{t("cloneFirst")}</p>
          </Callout>
        </motion.div>
      )}
      {res.verdict === "authentic" && res.piece?.flagged && (
        <motion.div {...enter(0)}>
          <Callout tone="good" icon={<ShieldCheck className="size-5" />}>
            <p>{t("authenticButFlagged")}</p>
          </Callout>
        </motion.div>
      )}
      {res.is_test && (
        <Callout tone="info" icon={<FlaskConical className="size-5 text-sky-700 dark:text-sky-300" />}>
          <p>{t("testRun")}</p>
        </Callout>
      )}

      <motion.div className="grid gap-3 sm:grid-cols-2" {...enter(1)}>
        <Link href="/verify" className={cn(retake ? GLASS_BTN : LIME_BTN, "w-full")}>
          <ScanLine className="size-5" aria-hidden /> {t("verifyAnother")}
        </Link>
        <ShareButton title={t("shareTitle", { verdict: tv(res.verdict) })} />
      </motion.div>

      {(res.certificate || res.piece) && (
        <motion.div {...enter(2)}>
          <CertificatePanel certificate={res.certificate} signature={res.signature} verdict={res.verdict} />
        </motion.div>
      )}

      {(res.match || res.viz_url) && (
        <motion.div {...enter(3)}>
          <MatchPanel match={res.match} inliers={res.inliers} thresholds={res.thresholds} vizUrl={res.viz_url} fftUrl={res.fft_url} />
        </motion.div>
      )}

      {res.regularity && (
        <motion.div {...enter(4)}>
          <RegularityPanel regularity={res.regularity} />
        </motion.div>
      )}

      {res.piece && (
        <motion.div {...enter(5)}>
          <PieceSummary piece={res.piece} source={res.piece_id_source} />
        </motion.div>
      )}

      <motion.div {...enter(6)}>
        <Timings timings={res.timings_ms} />
      </motion.div>

      <p className="glass mx-auto w-fit rounded-full px-4 py-1.5 text-center text-[13px] text-foreground/75">
        {t("checkedAt", { date: formatDateTime(res.created_at, locale) })} · <span className="font-mono">{res.verification_id.slice(0, 8)}</span>
      </p>
    </div>
  );
}
