"use client";

import { BadgeCheck, KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { verifyCertificate, type SignatureCheck } from "@/lib/crypto";
import type { Certificate } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useSignatureCheck(cert: Certificate | Record<string, unknown> | null | undefined, signature: string | null | undefined) {
  const [result, setResult] = useState<{ key: string; check: SignatureCheck } | null>(null);
  const key = cert && signature ? JSON.stringify(cert) + signature : null;
  useEffect(() => {
    if (!cert || !signature || !key) return;
    let alive = true;
    verifyCertificate(cert, signature).then((check) => {
      if (alive) setResult({ key, check });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return "missing" as const;
  return result?.key === key ? result.check : ("checking" as const);
}

/** Re-verifies the Ed25519 certificate in the browser and says so. */
export function SignatureBadge({
  certificate,
  signature,
  className,
  showExplain = false,
}: {
  certificate: Certificate | Record<string, unknown> | null | undefined;
  signature: string | null | undefined;
  className?: string;
  showExplain?: boolean;
}) {
  const t = useTranslations("common.signature");
  const state = useSignatureCheck(certificate, signature);
  const base = "inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border px-3.5 py-2.5 text-sm font-medium";
  let body;
  if (state === "checking") {
    body = (
      <span className={cn(base, "glass text-foreground/70")} role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> {t("checking")}
      </span>
    );
  } else if (state === "missing") {
    body = <span className={cn(base, "glass text-foreground/60")}>{t("missing")}</span>;
  } else if (state.valid) {
    body = (
      <span
        className={cn(base, "border-zari/40 bg-gradient-to-r from-[#fff8e1]/90 to-white/80 text-[#6b5410] dark:from-[#3a3010]/70 dark:to-white/5 dark:text-[#f0d77a]")}
        role="status"
        data-testid="signature-valid"
      >
        <BadgeCheck className="size-4 text-zari" aria-hidden /> {t("valid")}
        <span className="ml-1 inline-flex items-center gap-1 text-[11px] font-normal opacity-70">
          <KeyRound className="size-3" aria-hidden /> {state.keySource === "build" ? t("keyFromBuild") : t("keyFromApi")}
        </span>
      </span>
    );
  } else {
    body = (
      <span className={cn(base, "border-danger/40 bg-danger/10 text-[#b4232a] dark:text-[#ff8589]")} role="alert" data-testid="signature-invalid">
        <ShieldAlert className="size-4" aria-hidden /> {t("invalid")}
      </span>
    );
  }
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {body}
      {showExplain && <p className="text-[13px] text-muted-foreground">{t("explain")}</p>}
    </div>
  );
}
