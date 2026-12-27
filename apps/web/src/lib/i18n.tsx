"use client";

// Client-side i18n (English + Hindi) with next-intl. Both bundles ship with the app (they are small),
// so every page can be prerendered; the choice is kept in localStorage and applied after hydration.
import { NextIntlClientProvider } from "next-intl";
import { useEffect, type ReactNode } from "react";

import { LOCALE_KEY, readLocal, useLocal, writeLocal } from "@/lib/local";
import enAbout from "@/messages/en/about.json";
import enCommon from "@/messages/en/common.json";
import enConsole from "@/messages/en/console.json";
import enLab from "@/messages/en/lab.json";
import enLanding from "@/messages/en/landing.json";
import enVerify from "@/messages/en/verify.json";
import hiAbout from "@/messages/hi/about.json";
import hiCommon from "@/messages/hi/common.json";
import hiConsole from "@/messages/hi/console.json";
import hiLab from "@/messages/hi/lab.json";
import hiLanding from "@/messages/hi/landing.json";
import hiVerify from "@/messages/hi/verify.json";

export type Locale = "en" | "hi";
type Messages = Record<string, unknown>;

const en: Messages = { common: enCommon, landing: enLanding, verify: enVerify, console: enConsole, lab: enLab, about: enAbout };
const hiOnly: Messages = { common: hiCommon, landing: hiLanding, verify: hiVerify, console: hiConsole, lab: hiLab, about: hiAbout };

function deepMerge(base: Messages, over: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const b = base[k];
    out[k] = v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object" ? deepMerge(b as Messages, v as Messages) : v;
  }
  return out;
}

// Hindi falls back to English for any key that has not been translated yet.
const hi = deepMerge(en, hiOnly);
export const MESSAGES: Record<Locale, Messages> = { en, hi };

const setLocale = (l: Locale) => writeLocal(LOCALE_KEY, l);

export function useLocaleChoice(): [Locale, (l: Locale) => void] {
  const stored = useLocal(LOCALE_KEY);
  const locale: Locale = stored === "hi" ? "hi" : "en";
  return [locale, setLocale];
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale] = useLocaleChoice();

  useEffect(() => {
    // First visit: follow the browser if it prefers Hindi.
    if (readLocal(LOCALE_KEY) === null && navigator.language?.toLowerCase().startsWith("hi")) writeLocal(LOCALE_KEY, "hi");
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone="Asia/Kolkata"
      onError={() => {}}
      getMessageFallback={({ key }) => key.split(".").pop() ?? key}
    >
      {children}
    </NextIntlClientProvider>
  );
}
