"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { ConsoleProvider } from "@/components/console/console-context";
import { IconRail, MobileTabBar } from "@/components/console/icon-rail";
import { LoginCard } from "@/components/console/login-card";
import { TopBar } from "@/components/console/top-bar";
import { api, ApiError } from "@/lib/api";
import { useCoopKey } from "@/lib/local";
import type { Cooperative } from "@/lib/types";

/** Auth gate + the big glass panel with top bar, icon rail and (on phones) a bottom tab bar. */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const [key, setKey] = useCoopKey();
  const [coop, setCoop] = useState<Cooperative | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let alive = true;
    const done = (c: Cooperative | null) => {
      if (!alive) return;
      setCoop(c);
      setChecking(false);
    };
    if (!key) {
      queueMicrotask(() => done(null));
      return;
    }
    api.coop
      .me(key)
      .then((c) => done(c))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setKey(null);
        done(null);
      });
    return () => {
      alive = false;
    };
  }, [key, setKey]);

  if (!key || (!checking && !coop)) {
    return (
      <LoginCard
        onLogin={(k, c) => {
          setCoop(c);
          setKey(k);
        }}
      />
    );
  }
  if (!coop) {
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <Loader2 className="size-6 animate-spin text-leaf" aria-label="Loading" />
      </div>
    );
  }

  return (
    <ConsoleProvider coopKey={key} coop={coop}>
      <div className="min-h-dvh p-2 pb-24 sm:p-4 md:pb-4 xl:p-6">
        <div className="glass-panel mx-auto flex min-h-[calc(100dvh-1rem)] max-w-[1600px] flex-col gap-4 p-3 sm:min-h-[calc(100dvh-2rem)] sm:p-5 xl:min-h-[calc(100dvh-3rem)] xl:p-6">
          <TopBar />
          <div className="flex flex-1 gap-4 xl:gap-6">
            <IconRail />
            <main id="main" className="min-w-0 flex-1">
              {children}
            </main>
          </div>
        </div>
      </div>
      <MobileTabBar />
    </ConsoleProvider>
  );
}
