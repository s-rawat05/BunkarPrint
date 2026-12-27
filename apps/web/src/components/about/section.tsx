import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Darker than leaf-deep so small green text keeps AA contrast on the light glass. */
export const GREEN_TEXT = "text-[#3b6b27] dark:text-lime";

export function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
  className,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("glass-panel scroll-mt-32 p-5 sm:p-8 lg:p-10", className)}>
      <p className={cn("text-sm font-semibold", GREEN_TEXT)}>{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-1.5 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {lead && <p className="mt-3 max-w-3xl text-[17px] leading-relaxed text-foreground/80">{lead}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

export function Card({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "article" | "li" | "section" }) {
  return <Tag className={cn("glass rounded-3xl p-5", className)}>{children}</Tag>;
}
