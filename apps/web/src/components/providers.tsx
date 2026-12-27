"use client";

import type { ReactNode } from "react";

import { ServiceWorkerRegistration } from "@/components/pwa/sw-register";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { ThemeSync } from "@/lib/theme";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <ThemeSync />
      <ServiceWorkerRegistration />
      <TooltipProvider>{children}</TooltipProvider>
    </I18nProvider>
  );
}
