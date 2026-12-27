"use client";

import { Camera, Check, CheckCircle2, FileDown, ImageUp, Loader2, Plus, Printer, RotateCcw, Stamp, XCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { SignatureBadge } from "@/components/bp/signature-badge";
import { useConsole } from "@/components/console/console-context";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDateTime, formatInt } from "@/lib/format";
import { useLocaleChoice } from "@/lib/i18n";
import type { CaptureOut, CaptureResult, FinalizeResult, LoomType, ProductType, Weaver } from "@/lib/types";
import { cn } from "@/lib/utils";

const PRODUCTS: ProductType[] = ["saree", "dupatta", "fabric", "carpet", "chikankari", "other"];
const LOOMS: LoomType[] = ["handloom", "powerloom", "unknown"];
const ID_RE = /^BP-[0-9A-HJKMNP-TV-Z]{6}$/;

interface Slot {
  status: "empty" | "uploading" | "accepted" | "rejected";
  preview?: string;
  result?: CaptureResult;
  capture?: CaptureOut;
}

const field = "glass-strong h-12 w-full rounded-2xl px-4 text-[15px] outline-none focus:ring-2 focus:ring-ring";
const labelCls = "space-y-1.5 text-sm font-medium";

function Stepper({ step, labels }: { step: number; labels: string[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Progress">
      {labels.map((l, i) => (
        <li key={l} className="flex items-center gap-2" aria-current={i === step ? "step" : undefined}>
          <span
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm font-medium transition",
              i === step ? "bg-leaf text-white" : i < step ? "glass-strong text-foreground" : "glass text-muted-foreground",
            )}
          >
            <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-[12px]", i === step ? "bg-white/25" : "bg-black/5 dark:bg-white/10")}>
              {i < step ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            {l}
          </span>
          {i < labels.length - 1 && <span className="hidden h-px w-4 bg-hairline sm:block" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

export function RegisterWizard() {
  const t = useTranslations("console.register");
  const tc = useTranslations("common");
  const { coopKey, coop, refresh } = useConsole();
  const params = useSearchParams();
  const resumeId = params.get("piece");
  const [step, setStep] = useState(0);
  const [weavers, setWeavers] = useState<Weaver[] | null>(null);
  const [weaverId, setWeaverId] = useState<string | null>(null);
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    api.coop.weavers(coopKey).then((w) => {
      setWeavers(w);
      if (w.length) setWeaverId((cur) => cur ?? w[w.length - 1].id);
    });
  }, [coopKey]);

  // Resume a draft: /console/register?piece=BP-XXXXXX
  useEffect(() => {
    if (!resumeId) return;
    api.coop.piece(coopKey, resumeId).then((d) => {
      if (d.piece.status !== "draft") return;
      setPieceId(d.piece.id);
      setWeaverId(d.weaver.id);
      setStep(3);
    });
  }, [coopKey, resumeId]);

  const labels = t.raw("steps") as string[];
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-[52px]">{t("title")}</h1>
        <p className="mt-3 text-[15px] text-muted-foreground">{t("subtitle")}</p>
      </div>
      <Stepper step={step} labels={labels} />
      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={reduce ? false : { opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? undefined : { opacity: 0, x: -24 }}
          transition={{ duration: 0.25 }}
        >
          {step === 0 && (
            <WeaverStep
              weavers={weavers}
              selected={weaverId}
              onSelect={setWeaverId}
              onCreated={(w) => {
                setWeavers((ws) => [...(ws ?? []), w]);
                setWeaverId(w.id);
              }}
              onNext={() => setStep(1)}
              setError={setError}
            />
          )}
          {step === 1 && weaverId && (
            <DetailsStep
              weaverId={weaverId}
              onBack={() => setStep(0)}
              onCreated={(id) => {
                setPieceId(id);
                setStep(2);
                refresh();
              }}
              setError={setError}
            />
          )}
          {step === 2 && pieceId && <TagStep pieceId={pieceId} onNext={() => setStep(3)} />}
          {step === 3 && pieceId && <CaptureStep pieceId={pieceId} onNext={() => setStep(4)} setError={setError} />}
          {step === 4 && pieceId && (
            <FinalizeStep
              pieceId={pieceId}
              coopName={coop.name}
              weaverName={weavers?.find((w) => w.id === weaverId)?.display_name ?? ""}
              onRetake={() => setStep(3)}
              onDone={refresh}
              onAnother={() => {
                setPieceId(null);
                setStep(0);
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <p className="text-[12px] text-muted-foreground">{tc("footer.privacy")}</p>
    </div>
  );
}

// ------------------------------------------------------------------ step 1

function WeaverStep({
  weavers,
  selected,
  onSelect,
  onCreated,
  onNext,
  setError,
}: {
  weavers: Weaver[] | null;
  selected: string | null;
  onSelect: (id: string) => void;
  onCreated: (w: Weaver) => void;
  onNext: () => void;
  setError: (e: string | null) => void;
}) {
  const t = useTranslations("console.register");
  const tb = useTranslations("common.badges");
  const { coopKey } = useConsole();
  const [form, setForm] = useState({ display_name: "", cluster: "", locality: "", craft: "", years_experience: "", consent_public: false });
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const w = await api.coop.createWeaver(coopKey, {
        display_name: form.display_name.trim(),
        cluster: form.cluster.trim() || null,
        locality: form.locality.trim() || null,
        craft: form.craft.trim() || null,
        years_experience: form.years_experience ? Number(form.years_experience) : null,
        consent_public: form.consent_public,
      });
      onCreated(w);
      setForm({ display_name: "", cluster: "", locality: "", craft: "", years_experience: "", consent_public: false });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="glass space-y-3 rounded-3xl p-5" aria-labelledby="choose">
        <h2 id="choose" className="text-lg font-medium">
          {t("weaver.choose")}
        </h2>
        {weavers === null && <div className="skeleton h-24 rounded-2xl" />}
        {weavers?.length === 0 && <p className="text-sm text-muted-foreground">{t("weaver.none")}</p>}
        <div role="radiogroup" className="space-y-2">
          {weavers?.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={selected === w.id}
              onClick={() => onSelect(w.id)}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition",
                selected === w.id ? "bg-leaf text-white" : "glass-strong hover:bg-white/80 dark:hover:bg-white/10",
              )}
            >
              <span>
                <span className="block font-medium">{w.display_name}</span>
                <span className={cn("text-[12px]", selected === w.id ? "text-white/85" : "text-muted-foreground")}>
                  {[w.cluster, w.craft].filter(Boolean).join(" · ")}
                  {w.is_demo ? ` · ${tb("sampleProfile")}` : ""}
                </span>
              </span>
              {selected === w.id && <CheckCircle2 className="size-5" aria-hidden />}
            </button>
          ))}
        </div>
        <button type="button" disabled={!selected} onClick={onNext} className="lime-cta mt-2 h-12 w-full rounded-full font-semibold disabled:opacity-50">
          {t("next")}
        </button>
      </section>
      <form onSubmit={add} className="glass space-y-3 rounded-3xl p-5" aria-labelledby="add-weaver">
        <h2 id="add-weaver" className="flex items-center gap-2 text-lg font-medium">
          <Plus className="size-5" aria-hidden /> {t("weaver.add")}
        </h2>
        <label className={labelCls}>
          <span>{t("weaver.name")}</span>
          <input required className={field} value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelCls}>
            <span>{t("weaver.cluster")}</span>
            <input className={field} value={form.cluster} onChange={(e) => setForm({ ...form, cluster: e.target.value })} />
          </label>
          <label className={labelCls}>
            <span>{t("weaver.locality")}</span>
            <input className={field} value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} />
          </label>
          <label className={labelCls}>
            <span>{t("weaver.craft")}</span>
            <input className={field} value={form.craft} onChange={(e) => setForm({ ...form, craft: e.target.value })} />
          </label>
          <label className={labelCls}>
            <span>{t("weaver.years")}</span>
            <input type="number" min={0} max={90} inputMode="numeric" className={field} value={form.years_experience} onChange={(e) => setForm({ ...form, years_experience: e.target.value })} />
          </label>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-5 accent-[#6ba34a]" checked={form.consent_public} onChange={(e) => setForm({ ...form, consent_public: e.target.checked })} />
          <span>
            {t("weaver.consent")}
            <span className="block text-[12px] text-muted-foreground">{t("weaver.consentNote")}</span>
          </span>
        </label>
        <button type="submit" disabled={busy || !form.display_name.trim()} className="glass-strong h-12 w-full rounded-full font-semibold disabled:opacity-50">
          {busy ? <Loader2 className="mx-auto size-4 animate-spin" aria-hidden /> : t("weaver.save")}
        </button>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ step 2

function DetailsStep({ weaverId, onBack, onCreated, setError }: { weaverId: string; onBack: () => void; onCreated: (id: string) => void; setError: (e: string | null) => void }) {
  const t = useTranslations("console.register");
  const tc = useTranslations("common");
  const { coopKey } = useConsole();
  const [f, setF] = useState({ title: "", product_type: "saree" as ProductType, motif: "", yarn: "", loom_type: "handloom" as LoomType, days_on_loom: "", preprinted: false, id: "" });
  const [busy, setBusy] = useState(false);
  const idOk = !f.preprinted || ID_RE.test(f.id.trim().toUpperCase());

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.coop.createPiece(coopKey, {
        ...(f.preprinted ? { id: f.id.trim().toUpperCase() } : {}),
        weaver_id: weaverId,
        title: f.title.trim(),
        product_type: f.product_type,
        motif: f.motif.trim() || undefined,
        yarn: f.yarn.trim() || undefined,
        loom_type: f.loom_type,
        days_on_loom: f.days_on_loom ? Number(f.days_on_loom) : null,
      });
      onCreated(r.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={create} className="glass space-y-4 rounded-3xl p-5 sm:p-6">
      <label className={labelCls}>
        <span>{t("details.title")}</span>
        <input required className={field} placeholder={t("details.titlePlaceholder")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelCls}>
          <span>{t("details.product")}</span>
          <select className={field} value={f.product_type} onChange={(e) => setF({ ...f, product_type: e.target.value as ProductType })}>
            {PRODUCTS.map((p) => (
              <option key={p} value={p}>
                {tc(`product.${p}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          <span>{t("details.loom")}</span>
          <select className={field} value={f.loom_type} onChange={(e) => setF({ ...f, loom_type: e.target.value as LoomType })}>
            {LOOMS.map((l) => (
              <option key={l} value={l}>
                {tc(`loom.${l}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          <span>{t("details.days")}</span>
          <input type="number" min={0} max={3650} inputMode="numeric" className={field} value={f.days_on_loom} onChange={(e) => setF({ ...f, days_on_loom: e.target.value })} />
        </label>
        <label className={labelCls}>
          <span>{t("details.motif")}</span>
          <input className={field} value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} />
        </label>
        <label className={cn(labelCls, "sm:col-span-2")}>
          <span>{t("details.yarn")}</span>
          <input className={field} value={f.yarn} onChange={(e) => setF({ ...f, yarn: e.target.value })} />
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-[#6ba34a]" checked={f.preprinted} onChange={(e) => setF({ ...f, preprinted: e.target.checked })} />
        {t("details.preprinted")}
      </label>
      {f.preprinted && (
        <label className={labelCls}>
          <span>{t("details.preprintedId")}</span>
          <input className={cn(field, "font-mono uppercase", !idOk && "ring-2 ring-danger")} placeholder="BP-7K3Q9X" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value })} aria-invalid={!idOk} />
        </label>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="glass h-12 rounded-full px-5 font-medium">
          {t("back")}
        </button>
        <button type="submit" disabled={busy || !f.title.trim() || !idOk} className="lime-cta h-12 flex-1 rounded-full font-semibold disabled:opacity-50">
          {busy ? <Loader2 className="mx-auto size-4 animate-spin" aria-hidden /> : t("details.create")}
        </button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ step 3

function TagStep({ pieceId, onNext }: { pieceId: string; onNext: () => void }) {
  const t = useTranslations("console.register.tag");
  return (
    <section className="glass grid gap-6 rounded-3xl p-5 sm:p-6 md:grid-cols-[1fr_auto]">
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold">{t("created", { id: pieceId })}</h2>
        <ol className="space-y-3 text-[15px]">
          {[t("print"), t("cut"), t("attach")].map((s, i) => (
            <li key={s} className="flex gap-3">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-leaf text-sm font-semibold text-white">{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <a href={api.tagPdfUrl(pieceId)} target="_blank" rel="noreferrer" className="lime-cta inline-flex h-12 items-center gap-2 rounded-full px-5 font-semibold">
            <FileDown className="size-4" aria-hidden /> {t("a4")}
          </a>
          <a href={api.tagPdfUrl(pieceId, "label")} target="_blank" rel="noreferrer" className="glass-strong inline-flex h-12 items-center gap-2 rounded-full px-5 font-medium">
            <Printer className="size-4" aria-hidden /> {t("label")}
          </a>
        </div>
        <button type="button" onClick={onNext} className="glass-strong h-12 w-full rounded-full font-semibold sm:w-auto sm:px-8">
          {t("done")} →
        </button>
      </div>
      <object data={api.tagPdfUrl(pieceId, "label")} type="application/pdf" className="hidden h-[340px] w-[220px] rounded-2xl bg-white md:block" aria-label={`Tag ${pieceId}`}>
        <span className="sr-only">PDF preview</span>
      </object>
    </section>
  );
}

// ------------------------------------------------------------------ step 4

function QualityList({ result }: { result: CaptureResult }) {
  if (!result.quality) return null;
  return (
    <ul className="mt-2 space-y-1 text-[12px]">
      {result.quality.checks.map((c) => (
        <li key={c.name} className={cn("flex items-start gap-1.5", c.passed ? "text-muted-foreground" : "text-danger")}>
          {c.passed ? <Check className="mt-0.5 size-3.5 shrink-0 text-leaf" aria-hidden /> : <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
          <span>{c.message}</span>
        </li>
      ))}
    </ul>
  );
}

function CaptureStep({ pieceId, onNext, setError }: { pieceId: string; onNext: () => void; setError: (e: string | null) => void }) {
  const t = useTranslations("console.register.captures");
  const tr = useTranslations("console.register");
  const { coopKey } = useConsole();
  const [slots, setSlots] = useState<Slot[]>([{ status: "empty" }, { status: "empty" }, { status: "empty" }]);
  const cameraRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileRefs = useRef<(HTMLInputElement | null)[]>([]);

  // load existing captures when resuming a draft
  useEffect(() => {
    api.coop.piece(coopKey, pieceId).then((d) => {
      if (!d.captures.length) return;
      setSlots((s) => s.map((slot, i) => (d.captures[i] ? { status: "accepted", capture: d.captures[i], preview: d.captures[i].preview_url ?? undefined } : slot)));
    });
  }, [coopKey, pieceId]);

  async function upload(i: number, file: File) {
    setError(null);
    const old = slots[i];
    setSlots((s) => s.map((x, k) => (k === i ? { status: "uploading", preview: URL.createObjectURL(file) } : x)));
    try {
      if (old.capture) await api.coop.deleteCapture(coopKey, pieceId, old.capture.id);
      const r = await api.coop.uploadCapture(coopKey, pieceId, file);
      setSlots((s) =>
        s.map((x, k) => (k === i ? { status: r.accepted ? "accepted" : "rejected", result: r, capture: r.capture, preview: r.capture?.preview_url ?? x.preview } : x)),
      );
    } catch (e) {
      setError(errorMessage(e));
      setSlots((s) => s.map((x, k) => (k === i ? { status: "empty" } : x)));
    }
  }

  const accepted = slots.filter((s) => s.status === "accepted").length;
  const inconsistent = slots.some((s) => s.result?.consistent === false);
  const T = slots.find((s) => s.result?.thresholds)?.result?.thresholds?.T_accept ?? 40;
  const indexOf = (captureId: string) => slots.findIndex((s) => s.capture?.id === captureId) + 1;

  return (
    <section className="space-y-4">
      <div className="glass rounded-3xl p-5">
        <h2 className="text-lg font-medium">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("help")}</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {slots.map((s, i) => (
          <li key={i} className={cn("glass flex flex-col rounded-3xl p-4", s.status === "rejected" && "ring-2 ring-danger/50", s.status === "accepted" && "ring-1 ring-leaf/40")}>
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-black/5 dark:bg-white/5">
              {s.preview ? (
                /* eslint-disable-next-line @next/next/no-img-element -- local object URL / signed URL */
                <img src={s.preview} alt={`Capture ${i + 1}`} className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-5xl font-light text-muted-foreground/50">{i + 1}</div>
              )}
              {s.status === "uploading" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-sm text-white" role="status">
                  <Loader2 className="size-6 animate-spin" aria-hidden /> {t("uploading")}
                </div>
              )}
            </div>
            <div className="mt-3 min-h-[72px] text-sm" aria-live="polite">
              {s.status === "accepted" && (
                <>
                  <p className="flex items-center gap-1.5 font-medium text-leaf-deep dark:text-lime">
                    <CheckCircle2 className="size-4" aria-hidden /> {t("accepted")} · {t("keypoints", { count: formatInt(s.result?.n_keypoints ?? s.capture?.n_keypoints ?? 0) })}
                  </p>
                  {s.result?.consistency?.map((c) =>
                    c.inliers >= T ? (
                      <p key={c.capture_id} className="text-[12px] text-muted-foreground">
                        {t("consistent", { inliers: formatInt(c.inliers) })}
                      </p>
                    ) : (
                      <p key={c.capture_id} className="text-[12px] text-danger">
                        {t("inconsistent", { n: indexOf(c.capture_id), inliers: c.inliers })}
                      </p>
                    ),
                  )}
                </>
              )}
              {s.status === "rejected" && (
                <>
                  <p className="flex items-center gap-1.5 font-medium text-danger">
                    <XCircle className="size-4" aria-hidden /> {t("rejected")}
                  </p>
                  {s.result?.reasons.map((r) => (
                    <p key={r} className="text-[12px] text-danger">
                      {r}
                    </p>
                  ))}
                </>
              )}
              {s.result && <QualityList result={s.result} />}
            </div>
            <div className="mt-auto flex gap-2 pt-3">
              <input
                ref={(el) => {
                  cameraRefs.current[i] = el;
                }}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])}
                aria-label={t("take", { n: i + 1 })}
              />
              <input
                ref={(el) => {
                  fileRefs.current[i] = el;
                }}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => e.target.files?.[0] && upload(i, e.target.files[0])}
                aria-label={t("gallery")}
                data-testid={`capture-file-${i}`}
              />
              <button
                type="button"
                disabled={s.status === "uploading"}
                onClick={() => cameraRefs.current[i]?.click()}
                className={cn("inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-semibold", s.status === "accepted" ? "glass-strong" : "lime-cta")}
              >
                {s.status === "empty" ? <Camera className="size-4" aria-hidden /> : <RotateCcw className="size-4" aria-hidden />}
                {s.status === "empty" ? t("take", { n: i + 1 }) : t("retake")}
              </button>
              <button type="button" disabled={s.status === "uploading"} onClick={() => fileRefs.current[i]?.click()} aria-label={t("gallery")} className="glass inline-flex size-11 items-center justify-center rounded-full">
                <ImageUp className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <p className={cn("text-sm", accepted === 3 && !inconsistent ? "font-medium text-leaf-deep dark:text-lime" : "text-muted-foreground")}>
          {accepted >= 3 && !inconsistent ? t("ready") : t("need", { count: Math.max(0, 3 - accepted) })}
        </p>
        <button type="button" disabled={accepted < 3} onClick={onNext} className="lime-cta h-12 rounded-full px-6 font-semibold disabled:opacity-50">
          {tr("next")} →
        </button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ step 5

function FinalizeStep({
  pieceId,
  coopName,
  weaverName,
  onRetake,
  onDone,
  onAnother,
}: {
  pieceId: string;
  coopName: string;
  weaverName: string;
  onRetake: () => void;
  onDone: () => void;
  onAnother: () => void;
}) {
  const t = useTranslations("console.register");
  const tc = useTranslations("common");
  const { coopKey } = useConsole();
  const [locale] = useLocaleChoice();
  const [state, setState] = useState<"idle" | "working" | "done" | "failed">("idle");
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<FinalizeResult | null>(null);
  const [failure, setFailure] = useState<{ message: string; pairwise?: { a: string; b: string; inliers: number }[] } | null>(null);
  const stages = t.raw("finalize.stages") as string[];
  const reduce = useReducedMotion();

  async function run() {
    setState("working");
    setStage(0);
    const ticker = window.setInterval(() => setStage((s) => Math.min(s + 1, stages.length - 1)), reduce ? 50 : 650);
    try {
      const [r] = await Promise.all([api.coop.finalize(coopKey, pieceId), new Promise((res) => setTimeout(res, reduce ? 0 : 2600))]);
      setResult(r);
      setStage(stages.length);
      setState("done");
      onDone();
    } catch (e) {
      const d = e instanceof ApiError ? (e.detail as { message?: string; pairwise?: { a: string; b: string; inliers: number }[] }) : null;
      setFailure({ message: d?.message ?? errorMessage(e), pairwise: d?.pairwise });
      setState("failed");
    } finally {
      window.clearInterval(ticker);
    }
  }

  if (state === "done" && result) {
    const c = result.certificate;
    const appUrl = typeof window !== "undefined" ? window.location.origin : "";
    return (
      <div className="space-y-4">
        <motion.article
          initial={reduce ? false : { opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="print-area relative overflow-hidden rounded-[28px] border-2 border-zari/60 bg-gradient-to-br from-[#fffdf5] via-white to-[#fbf5e2] p-6 text-ink shadow-[0_30px_80px_-30px_rgba(120,90,10,0.5)] sm:p-9"
          aria-labelledby="cert-heading"
        >
          <div className="zari-rule absolute inset-x-6 top-4 h-0.5" aria-hidden />
          <div className="zari-rule absolute inset-x-6 bottom-4 h-0.5" aria-hidden />
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[#8a6d12]">BunkarPrint</p>
              <h2 id="cert-heading" className="mt-1 text-2xl font-semibold sm:text-3xl">
                {t("certificate.heading")}
              </h2>
            </div>
            <Stamp className="size-10 shrink-0 text-zari" aria-hidden />
          </div>
          <dl className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            <div>
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.piece")}</dt>
              <dd className="font-medium">
                {result.piece.title} <span className="font-mono text-sm">({c.piece_id})</span>
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.product")}</dt>
              <dd className="font-medium">{tc(`product.${result.piece.product_type}`)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.weaver")}</dt>
              <dd className="font-medium">{weaverName}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.cooperative")}</dt>
              <dd className="font-medium">{coopName}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.enrolled")}</dt>
              <dd className="font-medium">{formatDateTime(c.enrolled_at, locale)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.fingerprint")}</dt>
              <dd className="break-all font-mono text-[12px]">{c.fp_sha256}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[12px] text-[#6b5410]">{t("certificate.signature")}</dt>
              <dd className="break-all font-mono text-[11px] text-[#4a3a08]">{result.signature}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <SignatureBadge certificate={c} signature={result.signature} />
            <p className="text-[13px] font-medium">{t("certificate.verifyAt", { url: `${appUrl.replace(/^https?:\/\//, "")}/v/${c.piece_id}` })}</p>
          </div>
          <p className="mt-4 text-[12px] text-[#6b5410]">{t("certificate.note")}</p>
        </motion.article>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="lime-cta inline-flex h-12 items-center gap-2 rounded-full px-5 font-semibold">
            <Printer className="size-4" aria-hidden /> {t("finalize.print")}
          </button>
          <Link href={`/console/pieces/${pieceId}`} className="glass-strong inline-flex h-12 items-center rounded-full px-5 font-medium">
            {t("finalize.open")}
          </Link>
          <button type="button" onClick={onAnother} className="glass inline-flex h-12 items-center rounded-full px-5 font-medium">
            {t("finalize.another")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="glass space-y-5 rounded-3xl p-6">
      {state === "idle" && (
        <button type="button" onClick={run} className="lime-cta inline-flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-semibold">
          <Stamp className="size-5" aria-hidden /> {t("finalize.button")}
        </button>
      )}
      {state === "working" && (
        <div role="status" aria-live="polite" className="space-y-3">
          <p className="font-medium">{t("finalize.working")}</p>
          <ol className="space-y-2">
            {stages.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-2 text-sm", i <= stage ? "text-foreground" : "text-muted-foreground/60")}>
                {i < stage ? <CheckCircle2 className="size-4 text-leaf" aria-hidden /> : i === stage ? <Loader2 className="size-4 animate-spin text-leaf" aria-hidden /> : <span className="size-4 rounded-full border border-hairline" aria-hidden />}
                {s}
              </li>
            ))}
          </ol>
        </div>
      )}
      {state === "failed" && failure && (
        <div role="alert" className="space-y-3">
          <p className="font-semibold text-danger">{t("finalize.failed")}</p>
          <p className="text-sm">{failure.message}</p>
          {failure.pairwise && (
            <ul className="space-y-1 text-[13px] text-muted-foreground">
              {failure.pairwise.map((p) => (
                <li key={p.a + p.b} className="num">
                  {p.a.slice(0, 8)} ↔ {p.b.slice(0, 8)}: {p.inliers}
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={onRetake} className="lime-cta h-12 rounded-full px-5 font-semibold">
            {t("finalize.retake")}
          </button>
        </div>
      )}
    </section>
  );
}
