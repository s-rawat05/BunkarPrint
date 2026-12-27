"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { cn } from "@/lib/utils";

// Stylised QR modules on an 11×11 grid (finder squares drawn separately) — decorative only.
const QR_MODULES: [number, number][] = [
  [4, 0], [6, 0], [5, 1], [4, 2], [6, 2], [5, 3], [0, 4], [2, 4], [4, 4], [5, 4], [6, 4], [8, 4], [10, 4], [1, 5],
  [3, 5], [6, 5], [7, 5], [9, 5], [0, 6], [2, 6], [4, 6], [5, 6], [8, 6], [10, 6], [4, 7], [6, 7], [7, 7], [9, 7],
  [5, 8], [8, 8], [10, 8], [4, 9], [6, 9], [7, 9], [9, 9], [5, 10], [8, 10], [10, 10],
];
// White bits inside each 10×10 ArUco-style corner marker (3×3 grid of 2 px cells).
const MARKER_BITS: [number, number][][] = [
  [[0, 0], [2, 1], [1, 2]],
  [[1, 0], [0, 2], [2, 2]],
  [[2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 1], [2, 2], [2, 0]],
];

function Badge({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="9" fill="#b4ec51" stroke="#111418" strokeWidth="1.5" />
      <text y="3.8" textAnchor="middle" fontSize="11" fontWeight="700" fill="#111418" fontFamily="inherit">
        {n}
      </text>
    </g>
  );
}

/**
 * Top view: a phone held flat over a BunkarPrint tag lying on silk. The phone's camera preview
 * shows the whole tag (QR code + the cut-out window framed by four corner markers) inside the
 * viewfinder, with the flash on. Numbers 1–3 match the tips next to it.
 */
export function CaptureIllustration({ className, title, desc }: { className?: string; title: string; desc: string }) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const weave = `weave-${uid}`;
  const shade = `shade-${uid}`;
  const blur = `blur-${uid}`;
  const spill = `spill-${uid}`;
  const titleId = `t-${uid}`;
  const descId = `d-${uid}`;

  const marker = (x: number, y: number, bits: [number, number][], k: number) => (
    <g key={k} transform={`translate(${x} ${y})`}>
      <rect width="10" height="10" fill="#111418" />
      {bits.map(([bx, by], i) => (
        <rect key={i} x={2 + bx * 2} y={2 + by * 2} width="2" height="2" fill="#fff" />
      ))}
    </g>
  );

  const finder = (x: number, y: number) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width="12" height="12" fill="#111418" />
      <rect x="2" y="2" width="8" height="8" fill="#fff" />
      <rect x="4" y="4" width="4" height="4" fill="#111418" />
    </g>
  );

  const float = reduce ? undefined : { y: [0, -3, 0] };

  return (
    <svg viewBox="0 0 320 200" role="img" aria-labelledby={`${titleId} ${descId}`} className={cn("h-auto w-full", className)}>
      <title id={titleId}>{title}</title>
      <desc id={descId}>{desc}</desc>
      <defs>
        {/* silk weave: alternating over/under blocks with thread lines */}
        <pattern id={weave} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#7a1f30" />
          <rect width="3" height="3" fill="#8f2c3e" />
          <rect x="3" y="3" width="3" height="3" fill="#8f2c3e" />
          <path d="M0 1.5h6M0 4.5h6" stroke="#5e1523" strokeWidth="0.5" />
          <path d="M1.5 0v6M4.5 0v6" stroke="#a23a4c" strokeWidth="0.35" opacity="0.6" />
        </pattern>
        <linearGradient id={shade} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id={spill} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <filter id={blur} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {/* cloth */}
      <rect width="320" height="200" rx="20" fill={`url(#${weave})`} />
      <g fill="#d9a548" opacity="0.55">
        {[
          [24, 26], [300, 34], [18, 172], [296, 178], [160, 14], [160, 190], [16, 100], [306, 104],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="2.2" />
        ))}
      </g>
      <rect width="320" height="200" rx="20" fill={`url(#${shade})`} />
      {/* flash light falling on the cloth */}
      <ellipse cx="160" cy="104" rx="150" ry="96" fill={`url(#${spill})`} />

      <motion.g animate={float} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
        {/* shadow under the phone: it is held above the cloth */}
        <rect x="46" y="36" width="248" height="156" rx="26" fill="#000" opacity="0.38" filter={`url(#${blur})`} />

        {/* camera preview inside the screen: the tag, filling the frame */}
        <g>
          <rect x="46" y="32" width="228" height="136" rx="18" fill={`url(#${weave})`} />
          <rect x="46" y="32" width="228" height="136" rx="18" fill="#fff" opacity="0.06" />
          <g transform="translate(92 56)">
            <rect x="1.5" y="2.5" width="136" height="88" rx="6" fill="#000" opacity="0.22" />
            <rect width="136" height="88" rx="6" fill="#fbfbf8" stroke="#d6d3cb" strokeWidth="0.8" />
            {/* QR code */}
            <g transform="translate(8 14)">
              {QR_MODULES.map(([c, r], i) => (
                <rect key={i} x={c * 4} y={r * 4} width="4" height="4" fill="#111418" />
              ))}
              {finder(0, 0)}
              {finder(32, 0)}
              {finder(0, 32)}
            </g>
            <rect x="8" y="64" width="40" height="3" rx="1.5" fill="#c9c6bd" />
            <rect x="8" y="71" width="28" height="3" rx="1.5" fill="#c9c6bd" />
            {/* the cut-out window: the cloth itself shows through */}
            <rect x="72" y="20" width="44" height="44" fill={`url(#${weave})`} />
            <rect x="72" y="20" width="44" height="44" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="1" />
            {marker(61, 9, MARKER_BITS[0], 0)}
            {marker(117, 9, MARKER_BITS[1], 1)}
            {marker(61, 65, MARKER_BITS[2], 2)}
            {marker(117, 65, MARKER_BITS[3], 3)}
          </g>
          {/* viewfinder brackets around the whole tag */}
          <motion.g
            stroke="#b4ec51"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            animate={reduce ? undefined : { opacity: [1, 0.55, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M84 62V48h14M236 62V48h-14M84 138v14h14M236 138v14h-14" />
          </motion.g>
          {/* camera UI: flash on, shutter */}
          <g transform="translate(148 36)">
            <rect width="24" height="18" rx="9" fill="#111418" opacity="0.72" />
            <path d="M13.2 3.5 7.8 10h3.6l-1 4.5 5.4-6.6h-3.6z" fill="#f5c542" />
          </g>
          <circle cx="259" cy="100" r="9.5" fill="#fff" opacity="0.92" />
          <circle cx="259" cy="100" r="12.5" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.5" />
        </g>

        {/* phone body: a bezel ring around the screen */}
        <path
          fillRule="evenodd"
          fill="#15191d"
          d="M62 22h196a26 26 0 0 1 26 26v104a26 26 0 0 1-26 26H62a26 26 0 0 1-26-26V48a26 26 0 0 1 26-26Zm2 10a18 18 0 0 0-18 18v100a18 18 0 0 0 18 18h192a18 18 0 0 0 18-18V50a18 18 0 0 0-18-18Z"
        />
        <circle cx="41" cy="100" r="2.2" fill="#3a4047" />
        <path d="M62 23h196" stroke="#fff" strokeOpacity="0.18" strokeWidth="1" />

        <Badge x={242} y={160} n={1} />
        <Badge x={184} y={45} n={2} />
        <Badge x={284} y={24} n={3} />
      </motion.g>
    </svg>
  );
}
