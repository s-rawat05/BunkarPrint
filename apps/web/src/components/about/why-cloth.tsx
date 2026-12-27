"use client";

import { Blocks, CircleCheck, CircleX, QrCode, Fingerprint } from "lucide-react";
import { useTranslations } from "next-intl";

import { Section } from "@/components/about/section";
import { cn } from "@/lib/utils";

const COLS = [
  { key: "qr", icon: QrCode, passes: true },
  { key: "chain", icon: Blocks, passes: true },
  { key: "cloth", icon: Fingerprint, passes: false },
] as const;

export function WhyCloth() {
  const t = useTranslations("about.whyCloth");
  return (
    <Section id="why-cloth" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
      <ul className="grid gap-3 md:grid-cols-3">
        {COLS.map(({ key, icon: Icon, passes }) => (
          <li
            key={key}
            className={cn("glass flex flex-col rounded-3xl p-5", key === "cloth" && "border-leaf/50 bg-leaf/10 ring-1 ring-leaf/30 dark:bg-leaf/10")}
          >
            <span className="grid size-11 place-items-center rounded-2xl bg-white/70 dark:bg-white/10">
              <Icon className="size-5" aria-hidden />
            </span>
            <h3 className="mt-3 text-lg font-semibold">{t(`cols.${key}.title`)}</h3>
            <p className="mt-1.5 flex-1 text-[15px] text-foreground/80">{t(`cols.${key}.body`)}</p>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-foreground/10 pt-3">
              <span className="text-xs text-muted-foreground">{t("copies")}</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                  passes ? "bg-danger/12 text-[#a3242a] dark:text-[#ff9a9d]" : "bg-leaf/20 text-[#2e5e1f] dark:text-lime",
                )}
              >
                {passes ? <CircleCheck className="size-3.5" aria-hidden /> : <CircleX className="size-3.5" aria-hidden />}
                {t(`cols.${key}.result`)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">{t("footnote")}</p>
    </Section>
  );
}
