"use client";

import { Building2, Camera, FileQuestion, QrCode, ScanLine, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { SampleBadge, StatusBadge, SyntheticBadge } from "@/components/bp/badges";
import { api, API_CONFIGURED, ApiError, errorMessage } from "@/lib/api";
import { formatDate, formatInt } from "@/lib/format";
import type { PiecePublic } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CertificatePanel } from "./certificate-panel";
import { BigNumber, Card, ErrorCard, Fact, GLASS_BTN, LIME_BTN, PageSkeleton } from "./parts";
import { FlaggedBanner, RevokedBanner } from "./piece-bits";

type State = { kind: "loading" } | { kind: "ok"; piece: PiecePublic } | { kind: "notfound" } | { kind: "error"; offline: boolean; message: string };

export function PieceView() {
  const params = useParams<{ pieceId: string }>();
  const id = decodeURIComponent(String(params.pieceId ?? "")).trim().toUpperCase();
  const t = useTranslations("verify.piece");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .piece(id)
      .then((piece) => alive && setState({ kind: "ok", piece }))
      .catch((err) => {
        if (!alive) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 422)) setState({ kind: "notfound" });
        else setState({ kind: "error", offline: err instanceof ApiError && err.status === 0, message: errorMessage(err) });
      });
    return () => {
      alive = false;
    };
  }, [id, nonce]);

  if (state.kind === "loading") return <PageSkeleton />;
  if (state.kind === "notfound") return <NoRecord id={id} />;
  if (state.kind === "error")
    return (
      <ErrorCard
        title={t("loadError")}
        message={state.offline ? tc(API_CONFIGURED ? "errors.offline" : "errors.notConnected") : state.message}
        onRetry={() => {
          setState({ kind: "loading" });
          setNonce((n) => n + 1);
        }}
      />
    );
  return <PieceDetails piece={state.piece} />;
}

function NoRecord({ id }: { id: string }) {
  const t = useTranslations("verify.piece");
  return (
    <section className="glass-panel p-6 sm:p-8" role="status" aria-labelledby="norecord-title">
      <span className="grid size-14 place-items-center rounded-2xl bg-foreground/10 text-foreground/70">
        <FileQuestion className="size-7" aria-hidden />
      </span>
      <h1 id="norecord-title" className="mt-4 text-[40px] font-semibold leading-none tracking-tight text-foreground/85 sm:text-[48px]">
        {t("notFoundTitle")}
      </h1>
      <p className="mt-3 text-lg font-medium">{t("notFoundBody")}</p>
      <p className="mt-2 text-[15px] text-foreground/70">{t("notFoundHint")}</p>
      {id && (
        <p className="mt-3 break-all text-sm text-muted-foreground">
          {t("notFoundId")}: <span className="font-mono text-foreground/80">{id}</span>
        </p>
      )}
      <Link href="/verify" className={cn(GLASS_BTN, "mt-6 w-full")}>
        <Camera className="size-5" aria-hidden /> {t("verifyAnyway")}
      </Link>
    </section>
  );
}

function PieceDetails({ piece }: { piece: PiecePublic }) {
  const t = useTranslations("verify.piece");
  const tc = useTranslations("common");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const w = piece.weaver;
  const coop = piece.cooperative;
  const verifyHref = `/verify?piece=${encodeURIComponent(piece.id)}`;
  const enter = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] as const } };

  return (
    <div className="space-y-4">
      {piece.flagged && (
        <motion.div {...enter(0)}>
          <FlaggedBanner piece={piece} />
        </motion.div>
      )}
      {piece.status === "revoked" && <RevokedBanner />}

      <motion.header className="glass-panel overflow-hidden p-5 sm:p-7" {...enter(1)}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/70 px-2.5 py-1 font-mono text-[13px] font-semibold dark:bg-white/10">{piece.id}</span>
          <StatusBadge status={piece.status} />
          {piece.is_demo && <SampleBadge />}
        </div>
        <p className="mt-4 text-sm font-medium text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="mt-1 text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[40px]">{piece.title}</h1>
        <p className="mt-2 text-[15px] text-foreground/75">
          {[tc(`product.${piece.product_type}`), piece.motif, tc(`loom.${piece.loom_type}`)].filter(Boolean).join(" · ")}
        </p>

        {/* the most important message on this page */}
        <div className="mt-5 rounded-2xl border border-warning/50 bg-warning/15 p-4">
          <p className="flex items-start gap-2 font-semibold leading-snug text-amber-950 dark:text-amber-100">
            <QrCode className="mt-0.5 size-5 shrink-0" aria-hidden /> {t("qrWarningTitle")}
          </p>
          <p className="mt-1 pl-7 text-[15px] leading-snug text-amber-950/85 dark:text-amber-100/85">{t("qrWarningBody")}</p>
        </div>
        <Link href={verifyHref} className={cn(LIME_BTN, "mt-4 min-h-14 w-full text-[17px]")}>
          <ScanLine className="size-5" aria-hidden /> {t("verifyCta")}
        </Link>
      </motion.header>

      {piece.window_preview_url && (
        <motion.figure className="glass rounded-3xl p-3" {...enter(2)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed API URL with an expiry, not optimisable */}
          <img src={piece.window_preview_url} alt={t("windowAlt")} className="aspect-square w-full rounded-2xl object-cover" />
          <figcaption className="flex flex-wrap items-center gap-2 px-2 pb-1 pt-3 text-sm text-muted-foreground">
            {t("windowCaption")}
            {piece.synthetic_texture && <SyntheticBadge />}
          </figcaption>
        </motion.figure>
      )}

      <motion.div {...enter(3)}>
        <Card aria-labelledby="details-title">
          <h2 id="details-title" className="mb-4 text-lg font-semibold tracking-tight">
            {t("details")}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/55 p-4 dark:bg-white/5">
              <p className="text-[13px] text-muted-foreground">{t("daysOnLoom")}</p>
              {piece.days_on_loom !== null ? (
                <BigNumber value={formatInt(piece.days_on_loom)} unit={tc("units.days")} className="mt-1" />
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">{tc("badges.notMeasured")}</p>
              )}
            </div>
            <div className="rounded-2xl bg-white/55 p-4 dark:bg-white/5">
              <p className="text-[13px] text-muted-foreground">{t("enrolled")}</p>
              <p className="mt-2 text-lg font-semibold leading-tight">{formatDate(piece.enrolled_at, locale)}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">{t("verifications", { count: piece.verification_count })}</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
            <Fact label={t("product")}>{tc(`product.${piece.product_type}`)}</Fact>
            <Fact label={t("loom")}>{tc(`loom.${piece.loom_type}`)}</Fact>
            {piece.motif && <Fact label={t("motif")}>{piece.motif}</Fact>}
            {piece.yarn && <Fact label={t("yarn")}>{piece.yarn}</Fact>}
          </dl>
        </Card>
      </motion.div>

      <motion.div {...enter(4)}>
        <Card aria-labelledby="weaver-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="weaver-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <UserRound className="size-5 text-leaf-deep dark:text-lime" aria-hidden /> {t("weaverTitle")}
            </h2>
            {w.sample_profile && <SampleBadge profile />}
          </div>
          <p className={cn("text-xl font-semibold tracking-tight", !w.display_name && "text-base font-medium text-muted-foreground")}>
            {w.display_name ?? t("nameNotShared")}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
            {w.craft && <Fact label={t("craft")} className="col-span-2">{w.craft}</Fact>}
            {w.cluster && <Fact label={t("cluster")}>{w.cluster}</Fact>}
            {w.locality && <Fact label={t("locality")}>{w.locality}</Fact>}
            {w.years_experience !== null && <Fact label={t("experience")}>{t("years", { count: w.years_experience })}</Fact>}
          </dl>
        </Card>
      </motion.div>

      <motion.div {...enter(5)}>
        <Card aria-labelledby="coop-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="coop-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Building2 className="size-5 text-leaf-deep dark:text-lime" aria-hidden /> {t("coopTitle")}
            </h2>
            {coop.is_demo && <SampleBadge />}
          </div>
          <p className="text-lg font-semibold leading-snug">{coop.name}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
            <Fact label={t("district")}>{coop.district}</Fact>
            <Fact label={t("giNo")}>{coop.gi_authorised_user_no ?? <span className="font-normal text-muted-foreground">{t("notProvided")}</span>}</Fact>
          </dl>
        </Card>
      </motion.div>

      <motion.div {...enter(6)}>
        <CertificatePanel certificate={piece.certificate} signature={piece.signature} />
      </motion.div>

      <Link href={verifyHref} className={cn(LIME_BTN, "w-full")}>
        <ScanLine className="size-5" aria-hidden /> {t("verifyCta")}
      </Link>
    </div>
  );
}
