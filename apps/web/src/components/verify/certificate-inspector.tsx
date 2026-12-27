"use client";

import { Braces, RotateCcw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";

import { SignatureBadge } from "@/components/bp/signature-badge";
import type { Certificate } from "@/lib/types";
import { cn } from "@/lib/utils";


type Parsed = { ok: true; value: Record<string, unknown> } | { ok: false };

function parse(text: string): Parsed {
  try {
    const value = JSON.parse(text) as unknown;
    if (value === null || typeof value !== "object" || Array.isArray(value)) return { ok: false };
    return { ok: true, value: value as Record<string, unknown> };
  } catch {
    return { ok: false };
  }
}

/**
 * Definition-of-Done demo: an editable copy of the signed certificate that is re-verified in the
 * browser (Ed25519 over canonical JSON) on every edit. Change one character and the badge flips to
 * "invalid"; reformatting or reordering keys does not, because the signature covers canonical JSON.
 */
export function CertificateInspector({ certificate, signature, className }: { certificate: Certificate; signature: string; className?: string }) {
  const t = useTranslations("verify.cert");
  const original = useMemo(() => JSON.stringify(certificate, null, 2), [certificate]);
  const [text, setText] = useState(original);
  const parsed = useMemo(() => parse(text), [text]);
  const id = useId();
  const edited = text !== original;

  return (
    <div className={cn("space-y-3", className)}>
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <Braces className="size-4 text-zari" aria-hidden /> {t("inspectorTitle")}
          {edited && (
            <span className="ml-auto rounded-full bg-zari/15 px-2 py-0.5 text-[11px] font-semibold text-[#6b5410] dark:text-[#f0d77a]">{t("edited")}</span>
          )}
        </h3>
        <p id={`${id}-help`} className="mt-1 text-sm leading-snug text-muted-foreground">
          {t("inspectorBody")}
        </p>
      </div>
      <div>
        <label htmlFor={id} className="sr-only">
          {t("inspectorLabel")}
        </label>
        <textarea
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          rows={Math.min(12, original.split("\n").length + 1)}
          aria-describedby={`${id}-help ${id}-status`}
          aria-invalid={!parsed.ok || undefined}
          data-testid="certificate-json"
          className={cn(
            "block w-full resize-y rounded-2xl border bg-white/75 p-4 font-mono text-[12.5px] leading-relaxed text-foreground outline-none transition focus-visible:ring-3 focus-visible:ring-ring/40 dark:bg-black/30",
            edited ? "border-zari/60" : "border-black/10 dark:border-white/12",
            !parsed.ok && "border-warning",
          )}
        />
      </div>
      <div id={`${id}-status`} className="flex flex-wrap items-center gap-2">
        {parsed.ok ? (
          <SignatureBadge certificate={parsed.value} signature={signature} />
        ) : (
          <span role="alert" className="inline-flex items-center gap-2 rounded-2xl border border-warning/60 bg-warning/15 px-3.5 py-2.5 text-sm font-medium text-amber-900 dark:text-amber-100" data-testid="certificate-json-invalid">
            <TriangleAlert className="size-4" aria-hidden /> {t("invalidJson")}
          </span>
        )}
        {edited && (
          <button
            type="button"
            onClick={() => setText(original)}
            className="glass-strong inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium hover:bg-white/85 dark:hover:bg-white/15"
          >
            <RotateCcw className="size-4" aria-hidden /> {t("reset")}
          </button>
        )}
      </div>
    </div>
  );
}
