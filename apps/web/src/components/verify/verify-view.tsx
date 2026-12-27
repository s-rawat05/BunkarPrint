"use client";

import { Camera, ImageUp, MapPin, ScanLine, Smartphone, Zap, Maximize } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { api, API_CONFIGURED, ApiError, errorMessage } from "@/lib/api";
import type { VerifyResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

import { AnalysisSequence, type AnalysisPhase } from "./analysis-sequence";
import { CaptureIllustration } from "./capture-illustration";
import { Card, ErrorCard, GLASS_BTN, LIME_BTN } from "./parts";
import { prepareImage } from "./prepare-image";
import { localizeReason } from "./reasons";
import { rememberResult } from "./result-cache";

const PIECE_RE = /^BP-[0-9A-Z]{6}$/i;

export function parsePieceParam(raw: string | null): string | null {
  const v = raw?.trim() ?? "";
  return PIECE_RE.test(v) ? v.toUpperCase() : null;
}

type Phase = "idle" | AnalysisPhase | "error";

const TIPS = [
  { key: "frame", Icon: Maximize },
  { key: "flash", Icon: Zap },
  { key: "flat", Icon: Smartphone },
] as const;

export function VerifyView() {
  const t = useTranslations("verify");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const reduce = useReducedMotion();
  const pieceId = parsePieceParam(useSearchParams().get("piece"));

  const [city, setCity] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resized, setResized] = useState<{ width: number; height: number } | null>(null);
  const [response, setResponse] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const urlRef = useRef<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cityId = useId();

  // Bumped whenever the current flow is abandoned (new photo, retry, page hidden): late responses
  // from an abandoned flow are ignored.
  const flowRef = useRef(0);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    },
    [],
  );

  // With Cache Components, Next keeps this route alive but hidden (<Activity>) after we navigate to the
  // result. Reset on hide so "Back" shows a fresh capture screen instead of replaying the sequence
  // (and pushing to the result again).
  useLayoutEffect(
    () => () => {
      flowRef.current++;
      setPhase("idle");
      setResponse(null);
      setError(null);
    },
    [],
  );

  function describe(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 0) return tc(API_CONFIGURED ? "errors.offline" : "errors.notConnected");
      if (err.status === 429) return t("errors.rateLimited");
      return localizeReason(err.message, locale, (k, v) => t(`reasons.${k}`, v), (k) => t.has(`reasons.${k}`));
    }
    return errorMessage(err);
  }

  async function upload(blob: Blob, flow = ++flowRef.current) {
    setAttempt((a) => a + 1);
    setResponse(null);
    setError(null);
    setPhase("uploading");
    try {
      const res = await api.verify(blob, pieceId, city.trim() || null);
      if (flowRef.current !== flow) return;
      rememberResult(res);
      router.prefetch(`/result/${res.verification_id}`);
      setResponse(res);
      setPhase("revealing");
    } catch (err) {
      if (flowRef.current !== flow) return;
      setError(describe(err));
      setPhase("error");
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!file) return;
    const flow = ++flowRef.current;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); // the analysis card replaces the instructions
    setPhase("preparing");
    setError(null);
    setResponse(null);
    setResized(null);
    const prepared = await prepareImage(file);
    if (flowRef.current !== flow) return;
    setBlob(prepared.blob);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = prepared.width ? URL.createObjectURL(prepared.blob) : null;
    setPreviewUrl(urlRef.current);
    setResized(prepared.resized && prepared.width && prepared.height ? { width: prepared.width, height: prepared.height } : null);
    await upload(prepared.blob, flow);
  }

  function reset() {
    flowRef.current++;
    setPhase("idle");
    setResponse(null);
    setError(null);
  }

  const working = phase === "preparing" || phase === "uploading" || phase === "revealing";
  const compact = phase !== "idle";

  return (
    <div className="space-y-4">
      <motion.header
        className={cn("glass-panel px-5 sm:px-7", compact ? "py-5" : "py-6 sm:py-8")}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="flex items-center gap-2 text-sm font-medium text-[#3a6b25] dark:text-lime">
          <ScanLine className="size-4" aria-hidden /> {t("capture.eyebrow")}
        </p>
        <h1 className={cn("mt-2 font-semibold tracking-tight", compact ? "text-2xl" : "text-[32px] sm:text-[40px]", "leading-[1.12]")}>{t("capture.title")}</h1>
        {!compact && <p className="mt-3 text-[15px] leading-relaxed text-foreground/75">{t("capture.lead")}</p>}
        {pieceId && (
          <div className={cn("glass-strong flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3", compact ? "mt-3" : "mt-5")}>
            <div className="min-w-0">
              <p className="text-[13px] text-muted-foreground">{t("capture.pieceLabel")}</p>
              <p className="num font-mono text-lg font-semibold tracking-normal">{pieceId}</p>
              {!compact && <p className="text-[13px] text-muted-foreground">{t("capture.pieceHint")}</p>}
            </div>
            <Link href={`/v/${pieceId}`} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-[#3a6b25] underline-offset-4 hover:underline dark:text-lime">
              {t("capture.viewPiece")}
            </Link>
          </div>
        )}
      </motion.header>

      {/* Inputs live outside the conditional UI so their refs stay valid for "Choose another photo". */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} data-testid="camera-input" />
      <input ref={galleryRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} data-testid="gallery-input" />

      {working ? (
        <AnalysisSequence
          key={attempt}
          phase={phase as AnalysisPhase}
          previewUrl={previewUrl}
          resized={resized}
          response={response}
          onComplete={(res) => router.push(`/result/${res.verification_id}`)}
        />
      ) : phase === "error" ? (
        <ErrorCard title={t("errors.title")} message={error} onRetry={blob ? () => upload(blob) : undefined}>
          <button type="button" className={GLASS_BTN} onClick={() => galleryRef.current?.click()}>
            <ImageUp className="size-4" aria-hidden /> {t("errors.chooseAnother")}
          </button>
          <button type="button" className={GLASS_BTN} onClick={reset}>
            {tc("actions.back")}
          </button>
        </ErrorCard>
      ) : (
        <>
          <Card aria-labelledby="howto-title">
            <h2 id="howto-title" className="mb-4 text-lg font-semibold tracking-tight">
              {t("capture.illustrationTitle")}
            </h2>
            <div className="overflow-hidden rounded-2xl shadow-[0_10px_30px_-18px_rgb(0_0_0/0.6)]">
              <CaptureIllustration title={t("capture.illustrationTitle")} desc={t("capture.illustrationAlt")} />
            </div>
            <ol className="mt-5 space-y-3">
              {TIPS.map(({ key, Icon }, i) => (
                <li key={key} className="flex gap-3">
                  <span className="lime-cta grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold" aria-hidden>
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold leading-snug">
                      <Icon className="size-4 text-leaf-deep dark:text-lime" aria-hidden /> {t(`capture.tips.${key}.title`)}
                    </p>
                    <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{t(`capture.tips.${key}.body`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card aria-label={t("capture.takePhoto")}>
            <div className="space-y-2">
              <label htmlFor={cityId} className="flex items-center justify-between gap-2 text-sm font-semibold">
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4 text-muted-foreground" aria-hidden /> {t("capture.cityLabel")}
                </span>
                <span className="rounded-full bg-black/5 px-2 py-0.5 text-[12px] font-medium text-muted-foreground dark:bg-white/10">{t("capture.optional")}</span>
              </label>
              <Input
                id={cityId}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={80}
                autoComplete="address-level2"
                placeholder={t("capture.cityPlaceholder")}
                aria-describedby={`${cityId}-hint`}
                className="h-12 rounded-2xl border-black/10 bg-white/70 px-4 text-base dark:border-white/15 dark:bg-white/8"
              />
              <p id={`${cityId}-hint`} className="text-[13px] text-muted-foreground">
                {t("capture.cityHint")}
              </p>
            </div>
            <div className="mt-5 flex flex-col gap-3">
              <button type="button" className={cn(LIME_BTN, "min-h-14 w-full text-[17px]")} onClick={() => cameraRef.current?.click()}>
                <Camera className="size-5" aria-hidden /> {t("capture.takePhoto")}
              </button>
              <button type="button" className={cn(GLASS_BTN, "w-full")} onClick={() => galleryRef.current?.click()}>
                <ImageUp className="size-5" aria-hidden /> {t("capture.chooseGallery")}
              </button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
