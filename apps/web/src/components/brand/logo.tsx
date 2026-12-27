import { cn } from "@/lib/utils";

/** A small plain-weave mark: three warp and three weft threads interlacing. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-6", className)}>
      <defs>
        <linearGradient id="bp-lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7ed957" />
          <stop offset="1" stopColor="#4f8a35" />
        </linearGradient>
      </defs>
      {[9, 16, 23].map((x, i) => (
        <rect key={`w${x}`} x={x - 1.6} y="4" width="3.2" height="24" rx="1.6" fill="url(#bp-lg)" opacity={i === 1 ? 1 : 0.9} />
      ))}
      {[9, 16, 23].map((y, r) =>
        [9, 16, 23].map((x, c) =>
          (r + c) % 2 === 0 ? (
            <rect key={`f${x}-${y}`} x={x - 3.6} y={y - 1.6} width="7.2" height="3.2" rx="1.6" fill="#c9a227" />
          ) : null,
        ),
      )}
      {[9, 16, 23].map((y) => (
        <rect key={`l${y}`} x="4" y={y - 0.6} width="24" height="1.2" rx="0.6" fill="#c9a227" opacity="0.55" />
      ))}
    </svg>
  );
}

export function LogoTile({ className }: { className?: string }) {
  return (
    <span className={cn("glass-strong inline-flex size-11 items-center justify-center rounded-2xl shadow-sm", className)}>
      <LogoMark />
    </span>
  );
}
