"use client";

import { BadgeCheck, Fingerprint, ScrollText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { SignatureBadge } from "@/components/bp/signature-badge";
import { formatDateTime } from "@/lib/format";
import type { Certificate, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CertificateInspector } from "./certificate-inspector";
import { Card, Disclosure } from "./parts";

const KNOWN_FIELDS = ["piece_id", "product_type", "enrolled_at", "weaver_id", "cooperative_id", "fp_sha256", "v"] as const;

function Claim({ icon, title, body, children, tone }: { icon: ReactNode; title: ReactNode; body: ReactNode; children?: ReactNode; tone: "zari" | "leaf" }) {
  return (
    <div>
      <div className="flex gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-2xl",
            tone === "zari" ? "bg-zari/15 text-[#8a6a12] dark:text-[#f0d77a]" : "bg-leaf/15 text-leaf-deep dark:text-lime",
          )}
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{title}</h3>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{body}</p>
        </div>
      </div>
      {children && <div className="mt-3 sm:pl-[52px]">{children}</div>}
    </div>
  );
}

/**
 * The two claims, kept apart on purpose: the Ed25519 certificate proves WHO registered the piece;
 * only the cloth match proves THIS is that piece. Plus the certificate fields and the inspector.
 */
export function CertificatePanel({
  certificate,
  signature,
  verdict,
  className,
}: {
  certificate: Certificate | null;
  signature: string | null;
  verdict?: Verdict | null;
  className?: string;
}) {
  const t = useTranslations("verify.cert");
  const tv = useTranslations("common.verdict");
  const tp = useTranslations("common.product");
  const locale = useLocale();

  const fieldValue = (key: string, value: unknown): string => {
    if (key === "enrolled_at" && typeof value === "string") return formatDateTime(value, locale);
    if (key === "product_type" && typeof value === "string" && tp.has(value)) return `${tp(value)} (${value})`;
    return typeof value === "string" || typeof value === "number" ? String(value) : JSON.stringify(value);
  };
  const extraKeys = certificate ? Object.keys(certificate).filter((k) => !(KNOWN_FIELDS as readonly string[]).includes(k)) : [];

  return (
    <Card className={cn("relative overflow-hidden", className)} aria-labelledby="cert-title">
      <div className="zari-rule absolute inset-x-6 top-0 h-px" aria-hidden />
      <h2 id="cert-title" className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight">
        <ScrollText className="size-5 text-zari" aria-hidden /> {t("title")}
      </h2>
      <div className="space-y-5">
        <Claim icon={<BadgeCheck className="size-5" />} tone="zari" title={t("whoTitle")} body={t("whoBody")}>
          <SignatureBadge certificate={certificate} signature={signature} />
        </Claim>
        <Claim icon={<Fingerprint className="size-5" />} tone="leaf" title={t("clothTitle")} body={t("clothBody")}>
          {verdict && (
            <p className="inline-flex rounded-full bg-white/60 px-3 py-1 text-sm font-medium dark:bg-white/8">{t("clothResult", { verdict: tv(verdict) })}</p>
          )}
        </Claim>
      </div>

      {certificate && signature && (
        <Disclosure label={t("show")} openLabel={t("hide")} className="mt-5">
          <div className="space-y-5">
            <dl className="divide-y divide-black/5 overflow-hidden rounded-2xl bg-white/55 text-sm dark:divide-white/8 dark:bg-white/5">
              {[...KNOWN_FIELDS.filter((k) => k in certificate), ...extraKeys].map((key) => (
                <div key={key} className="grid gap-0.5 px-4 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
                  <dt className="text-muted-foreground">{t.has(`fields.${key}`) ? t(`fields.${key}`) : key}</dt>
                  <dd className={cn("min-w-0 break-all font-medium", /_id$|sha256/.test(key) && "font-mono text-[12.5px]")}>{fieldValue(key, certificate[key])}</dd>
                </div>
              ))}
              <div className="grid gap-0.5 px-4 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
                <dt className="text-muted-foreground">{t("signature")}</dt>
                <dd className="min-w-0 break-all font-mono text-[12.5px]">{signature}</dd>
              </div>
            </dl>
            <CertificateInspector certificate={certificate} signature={signature} />
          </div>
        </Disclosure>
      )}
    </Card>
  );
}
