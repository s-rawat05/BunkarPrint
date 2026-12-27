"use client";

import { Frame, Loader2, ScanSearch } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CompareResult } from "@/components/lab/compare-result";
import { FileDrop, type Picked } from "@/components/lab/file-drop";
import { LabError } from "@/components/lab/lab-error";
import { useLabRequest } from "@/components/lab/use-lab-request";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export function CompareTool() {
  const t = useTranslations("lab.compare");
  const [a, setA] = useState<Picked | null>(null);
  const [b, setB] = useState<Picked | null>(null);
  const req = useLabRequest(api.lab.compare);
  const ready = a !== null && b !== null && !req.pending;

  function submit() {
    if (a && b) void req.run(a.file, b.file);
  }

  return (
    <div className="space-y-6">
      <div className="max-w-3xl space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="text-foreground/80">{t("lead")}</p>
        <p className="flex items-start gap-2 rounded-2xl bg-leaf/10 p-3 text-sm">
          <Frame className="mt-0.5 size-4 shrink-0 text-leaf-deep dark:text-lime" aria-hidden />
          {t("requirement")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FileDrop id="lab-compare-a" label={t("photoA")} hint={t("photoAHint")} value={a} onChange={setA} disabled={req.pending} />
        <FileDrop id="lab-compare-b" label={t("photoB")} hint={t("photoBHint")} value={b} onChange={setB} disabled={req.pending} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={!ready}
          className="lime-cta inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
        >
          {req.pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ScanSearch className="size-5" aria-hidden />}
          {req.pending ? t("running") : t("submit")}
        </button>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {req.pending ? t("runningHint") : a && b ? "" : t("needBoth")}
        </p>
      </div>

      {req.error !== null && <LabError error={req.error} onRetry={submit} />}

      {req.data && (
        <section
          aria-busy={req.pending}
          aria-label={t("title")}
          className={cn("glass rounded-3xl p-4 transition-opacity sm:p-6", req.pending && "opacity-50")}
        >
          <CompareResult result={req.data} labelA={t("photoA")} labelB={t("photoB")} />
        </section>
      )}
    </div>
  );
}
