"use client";

import { Languages, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { useLocaleChoice } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const btn =
  "glass inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground/80 transition hover:text-foreground hover:bg-white/70 dark:hover:bg-white/10";

/** One tap switches English ↔ Hindi. */
export function LocaleToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [locale, setLocale] = useLocaleChoice();
  const t = useTranslations("common.toggle");
  const next = locale === "en" ? "hi" : "en";
  return (
    <button
      type="button"
      className={cn(btn, className)}
      onClick={() => setLocale(next)}
      aria-label={next === "hi" ? t("switchToHindi") : t("switchToEnglish")}
      lang={next}
    >
      <Languages className="size-4" aria-hidden />
      {!compact && <span>{next === "hi" ? "हिंदी" : "English"}</span>}
    </button>
  );
}

export function ThemePair({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const t = useTranslations("common.toggle");
  return (
    <div className={cn("glass inline-flex items-center gap-1 rounded-full p-1", className)} role="group" aria-label={t("theme")}>
      {(["dark", "light"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          aria-label={t(mode)}
          aria-pressed={theme === mode}
          onClick={() => setTheme(mode)}
          className={cn(
            "inline-flex size-9 items-center justify-center rounded-full transition",
            theme === mode ? "bg-white text-ink shadow-sm dark:bg-white/15 dark:text-white" : "text-foreground/60 hover:text-foreground",
          )}
        >
          {mode === "dark" ? <Moon className="size-4" aria-hidden /> : <Sun className="size-4" aria-hidden />}
        </button>
      ))}
    </div>
  );
}
