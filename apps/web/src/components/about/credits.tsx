"use client";

import { ImageIcon, Database } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Section } from "@/components/about/section";

type Credit = { name: string; licence: string; note?: string };

const GROUPS: { key: "web" | "api" | "vision" | "testing" | "fonts"; items: Credit[] }[] = [
  {
    key: "web",
    items: [
      { name: "Next.js", licence: "MIT" },
      { name: "React", licence: "MIT" },
      { name: "Tailwind CSS", licence: "MIT" },
      { name: "shadcn/ui", licence: "MIT" },
      { name: "Base UI", licence: "MIT" },
      { name: "Motion", licence: "MIT" },
      { name: "lucide", licence: "ISC" },
      { name: "next-intl", licence: "MIT" },
      { name: "@noble/ed25519", licence: "MIT" },
    ],
  },
  {
    key: "api",
    items: [
      { name: "FastAPI", licence: "MIT" },
      { name: "Uvicorn", licence: "BSD-3-Clause" },
      { name: "Pydantic", licence: "MIT" },
      { name: "SQLAlchemy", licence: "MIT" },
      { name: "Alembic", licence: "MIT" },
      { name: "psycopg", licence: "LGPL-3.0" },
      { name: "cryptography", licence: "Apache-2.0 / BSD" },
      { name: "ReportLab", licence: "BSD" },
      { name: "qrcode", licence: "BSD" },
      { name: "slowapi", licence: "MIT" },
      { name: "argon2-cffi", licence: "MIT" },
      { name: "supabase-py", licence: "MIT" },
    ],
  },
  {
    key: "vision",
    items: [
      { name: "OpenCV", licence: "Apache-2.0" },
      { name: "NumPy", licence: "BSD-3-Clause" },
      { name: "scikit-image", licence: "BSD-3-Clause" },
      { name: "Pillow", licence: "MIT-CMU" },
      { name: "pillow-heif", licence: "BSD-3-Clause" },
      { name: "Matplotlib", licence: "PSF-based" },
    ],
  },
  {
    key: "testing",
    items: [
      { name: "Playwright", licence: "Apache-2.0" },
      { name: "Vitest", licence: "MIT" },
    ],
  },
  {
    key: "fonts",
    items: [
      { name: "Satoshi", licence: "ITF Free Font License", note: "Indian Type Foundry, via Fontshare" },
      { name: "Plus Jakarta Sans", licence: "OFL-1.1", note: "via Fontsource" },
      { name: "Noto Sans Devanagari", licence: "OFL-1.1", note: "via Fontsource" },
      { name: "Fontsource", licence: "MIT" },
    ],
  },
];

const code = (chunks: ReactNode) => <code className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[0.9em]">{chunks}</code>;

export function Credits() {
  const t = useTranslations("about.credits");
  return (
    <Section id="credits" eyebrow={t("eyebrow")} title={t("title")}>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {GROUPS.map((g) => (
          <div key={g.key} className="glass rounded-3xl p-5">
            <h3 className="text-sm font-semibold">{t(`groups.${g.key}`)}</h3>
            <table className="mt-2 w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th scope="col">{t("project")}</th>
                  <th scope="col">{t("licence")}</th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((c) => (
                  <tr key={c.name} className="border-b border-hairline last:border-0">
                    <th scope="row" className="py-1.5 pr-3 text-left font-medium" lang="en">
                      {c.name}
                      {c.note && <span className="block text-xs font-normal text-muted-foreground">{c.note}</span>}
                    </th>
                    <td className="py-1.5 text-right align-top text-xs text-muted-foreground" lang="en">
                      {c.licence}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <div className="glass space-y-4 rounded-3xl p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ImageIcon className="size-4" aria-hidden /> {t("imagesTitle")}
            </h3>
            <p className="mt-1.5 text-sm text-foreground/80">{t.rich("images", { code })}</p>
          </div>
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Database className="size-4" aria-hidden /> {t("dataTitle")}
            </h3>
            <p className="mt-1.5 text-sm text-foreground/80">{t("data")}</p>
          </div>
        </div>
      </div>
    </Section>
  );
}
