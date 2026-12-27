"use client";

import { useTranslations } from "next-intl";

import { Section } from "@/components/about/section";

const ITEMS = ["tag", "small", "synthetic", "lighting", "deformation", "moved", "photo", "trust", "coldStart", "regularity"] as const;

export function Limitations() {
  const t = useTranslations("about.limitations");
  return (
    <Section id="limitations" eyebrow={t("eyebrow")} title={t("title")}>
      <ol className="grid gap-3 md:grid-cols-2">
        {ITEMS.map((k, i) => (
          <li key={k} className="glass flex gap-3 rounded-2xl p-4 text-[15px] leading-relaxed">
            <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-warning/20 text-xs font-semibold text-[#7a4f00] dark:text-warning">
              {i + 1}
            </span>
            <span>{t(`items.${k}`)}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
