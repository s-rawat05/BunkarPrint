"use client";

import { Check, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { GLASS_BTN } from "./parts";

/** navigator.share where available; otherwise copy the link, with an inline confirmation. */
export function ShareButton({ title, className }: { title: string; className?: string }) {
  const t = useTranslations("verify.result");
  const tc = useTranslations("common.actions");
  const [copied, setCopied] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  async function share() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        /* fall back to copying */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setFallbackUrl(null);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setFallbackUrl(url);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <button type="button" onClick={share} className={cn(GLASS_BTN, "w-full")}>
        {copied ? <Check className="size-5 text-leaf-deep dark:text-lime" aria-hidden /> : <Share2 className="size-5" aria-hidden />}
        {copied ? tc("copied") : t("share")}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? tc("copied") : ""}
      </span>
      {fallbackUrl && (
        <label className="text-[13px] text-muted-foreground">
          {t("copyFallback")}
          <input
            readOnly
            value={fallbackUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 block h-11 w-full rounded-xl border border-black/10 bg-white/80 px-3 font-mono text-[12px] text-foreground dark:border-white/15 dark:bg-white/10"
          />
        </label>
      )}
    </div>
  );
}
