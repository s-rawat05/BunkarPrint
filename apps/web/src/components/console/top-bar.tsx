"use client";

import { Bell, Download, Mic, Search, Settings, Sparkles } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { LogoTile } from "@/components/brand/logo";
import { useConsole } from "@/components/console/console-context";
import { SettingsDialog } from "@/components/console/icon-rail";
import { LocaleToggle, ThemePair } from "@/components/site/toggles";
import { useLocaleChoice } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const iconBtn =
  "glass relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground/75 transition hover:text-foreground hover:bg-white/80 dark:hover:bg-white/10";

/** Placeholder text that types and deletes a few example queries. */
function useTypingPlaceholder(hints: string[], idle: string, enabled: boolean) {
  const [text, setText] = useState(idle);
  useEffect(() => {
    if (!enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0,
      pos = 0,
      dir = 1,
      timer = 0;
    const tick = () => {
      const word = hints[i % hints.length];
      pos += dir;
      setText(word.slice(0, pos) + (dir > 0 && pos < word.length ? "" : ""));
      let wait = dir > 0 ? 90 : 45;
      if (dir > 0 && pos >= word.length) {
        dir = -1;
        wait = 1400;
      } else if (dir < 0 && pos <= 0) {
        dir = 1;
        i += 1;
        wait = 400;
      }
      timer = window.setTimeout(tick, wait);
    };
    timer = window.setTimeout(tick, 900);
    return () => window.clearTimeout(timer);
  }, [hints, enabled]);
  return enabled ? text || idle : idle;
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
};

function getRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function downloadCsv(rows: string[][], name: string) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function TopBar() {
  const t = useTranslations("console.topbar");
  const tn = useTranslations("console.nav");
  const { search, setSearch, dashboard, coop } = useConsole();
  const [locale] = useLocaleChoice();
  const [focused, setFocused] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechOk, setSpeechOk] = useState(false);
  const [settings, setSettings] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hints = t.raw("searchHints") as string[];
  const placeholder = useTypingPlaceholder(hints, t("search"), !focused && !search);
  const alerts = dashboard?.metrics.clone_alerts_open ?? 0;

  useEffect(() => {
    const id = window.setTimeout(() => setSpeechOk(!!getRecognition()), 0);
    return () => window.clearTimeout(id);
  }, []);

  function voice() {
    const R = getRecognition();
    if (!R) return;
    const r = new R();
    r.lang = locale === "hi" ? "hi-IN" : "en-IN";
    r.interimResults = false;
    r.onresult = (e) => setSearch(e.results[0]?.[0]?.transcript?.trim() ?? "");
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  }

  function report() {
    if (!dashboard) return;
    downloadCsv(
      [
        ["piece_id", "title", "status", "weaver", "verifications", "last_verdict", "last_inliers", "enrolled_at", "sample_data"],
        ...dashboard.recent_pieces.map((p) => [p.id, p.title, p.status, p.weaver_name, String(p.verifications), p.last_verdict ?? "", String(p.last_inliers ?? ""), p.enrolled_at ?? "", String(p.is_demo)]),
      ],
      `bunkarprint-${coop.name.replace(/\W+/g, "-").toLowerCase()}-report.csv`,
    );
  }

  return (
    <header className="flex flex-wrap items-center gap-2 sm:gap-3">
      <Link href="/console" className="flex items-center gap-3 pr-2" aria-label="BunkarPrint console">
        <LogoTile className="size-12" />
        <span className="hidden text-[19px] font-semibold tracking-tight sm:inline">BunkarPrint</span>
      </Link>

      <div className="order-last flex w-full items-center gap-2 md:order-none md:mx-auto md:w-auto">
        <label className="glass-strong flex h-11 flex-1 items-center gap-2.5 rounded-full px-4 md:w-[320px] md:flex-none lg:w-[380px]">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">{t("search")}</span>
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            type="search"
          />
        </label>
        {speechOk && (
          <button type="button" onClick={voice} aria-label={listening ? t("listening") : t("voice")} className={cn(iconBtn, listening && "bg-leaf text-white")}>
            <Mic className={cn("size-4", listening && "animate-pulse")} aria-hidden />
          </button>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <Link href="/verify" className="lime-cta inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold">
          <Sparkles className="size-4" aria-hidden />
          <span className="hidden sm:inline">{t("verifyPiece")}</span>
        </Link>
        <button type="button" onClick={report} aria-label={t("downloadReport")} title={t("downloadReport")} className={cn(iconBtn, "hidden sm:inline-flex")}>
          <Download className="size-4" aria-hidden />
        </button>
        <Link href="/console/alerts" aria-label={`${t("notifications")}: ${alerts}`} className={iconBtn}>
          <Bell className="size-4" aria-hidden />
          {alerts > 0 && (
            <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white">
              {alerts}
            </span>
          )}
        </Link>
        <LocaleToggle compact />
        <ThemePair className="hidden lg:inline-flex" />
        <button type="button" onClick={() => setSettings(true)} aria-label={tn("settings")} className={cn(iconBtn, "md:hidden")}>
          <Settings className="size-4" aria-hidden />
        </button>
        <SettingsDialog open={settings} onOpenChange={setSettings} />
      </div>
    </header>
  );
}
