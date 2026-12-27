"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { api, ApiError, errorMessage } from "@/lib/api";
import { useCoopKey } from "@/lib/local";
import type { Cooperative, Dashboard } from "@/lib/types";

interface ConsoleState {
  coopKey: string;
  coop: Cooperative;
  dashboard: Dashboard | null;
  dashboardError: string | null;
  refresh: () => Promise<void>;
  search: string;
  setSearch: (q: string) => void;
  signOut: () => void;
}

const Ctx = createContext<ConsoleState | null>(null);

export function useConsole(): ConsoleState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useConsole must be used inside the console");
  return v;
}

export function ConsoleProvider({ coopKey, coop, children }: { coopKey: string; coop: Cooperative; children: ReactNode }) {
  const [, setKey] = useCoopKey();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [dashboardError, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const refresh = useCallback(async () => {
    try {
      const d = await api.coop.dashboard(coopKey);
      setDashboard(d);
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setKey(null);
      setError(errorMessage(e));
    }
  }, [coopKey, setKey]);

  useEffect(() => {
    let alive = true;
    api.coop
      .dashboard(coopKey)
      .then((d) => alive && (setDashboard(d), setError(null)))
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 401) setKey(null);
        setError(errorMessage(e));
      });
    const id = window.setInterval(refresh, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [coopKey, refresh, setKey]);

  return (
    <Ctx.Provider value={{ coopKey, coop, dashboard, dashboardError, refresh, search, setSearch, signOut: () => setKey(null) }}>
      {children}
    </Ctx.Provider>
  );
}
