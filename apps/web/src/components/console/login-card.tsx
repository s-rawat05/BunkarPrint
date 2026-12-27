"use client";

import { KeyRound, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { LogoTile } from "@/components/brand/logo";
import { LocaleToggle, ThemePair } from "@/components/site/toggles";
import { api, errorMessage } from "@/lib/api";
import type { Cooperative } from "@/lib/types";

export function LoginCard({ onLogin }: { onLogin: (key: string, coop: Cooperative) => void }) {
  const t = useTranslations("console.login");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const k = key.trim();
    if (!k) return;
    setBusy(true);
    setError(null);
    try {
      onLogin(k, await api.coop.me(k));
    } catch (err) {
      setError((err as { status?: number }).status === 401 ? t("invalid") : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className="glass-panel w-full max-w-md space-y-6 p-7 sm:p-9" aria-labelledby="login-title">
        <div className="flex items-center justify-between">
          <LogoTile />
          <div className="flex gap-2">
            <LocaleToggle compact />
            <ThemePair />
          </div>
        </div>
        <div className="space-y-2">
          <h1 id="login-title" className="text-4xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <p className="text-[15px] text-muted-foreground">{t("subtitle")}</p>
        </div>
        <label className="block space-y-2">
          <span className="text-sm font-medium">{t("keyLabel")}</span>
          <span className="glass-strong flex h-12 items-center gap-2 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-ring">
            <KeyRound className="size-4 text-muted-foreground" aria-hidden />
            <input
              value={key}
              onChange={(e) => setKey(e.target.value)}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={t("keyPlaceholder")}
              className="w-full bg-transparent font-mono text-sm outline-none"
              aria-invalid={!!error}
              aria-describedby={error ? "login-error" : undefined}
            />
          </span>
        </label>
        {error && (
          <p id="login-error" role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="lime-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-full font-semibold disabled:opacity-70">
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {busy ? t("checking") : t("submit")}
        </button>
        <div className="space-y-1 text-[13px] text-muted-foreground">
          <p>{t("storedNote")}</p>
          <p>{t("noKey")}</p>
        </div>
      </form>
    </div>
  );
}
