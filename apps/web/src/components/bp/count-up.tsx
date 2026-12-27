"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { formatInt } from "@/lib/format";

/** Counts from 0 to `value` over 800 ms (ease-out) the first time it scrolls into view. */
export function CountUp({
  value,
  duration = 0.8,
  delay = 0,
  format = formatInt,
  className,
  startOnMount = false,
}: {
  value: number | null | undefined;
  duration?: number;
  delay?: number;
  format?: (n: number) => string;
  className?: string;
  /** start immediately instead of waiting until the number scrolls into view */
  startOnMount?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (value === null || value === undefined || reduce || (!inView && !startOnMount)) return;
    const controls = animate(0, value, { duration, delay, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [value, inView, reduce, duration, delay, startOnMount]);

  if (value === null || value === undefined) return <span className={className}>—</span>;
  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden>{format(reduce ? value : Number.isInteger(value) ? Math.round(shown) : shown)}</span>
    </span>
  );
}
