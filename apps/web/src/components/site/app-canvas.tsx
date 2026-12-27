import Image from "next/image";

import bg from "../../../public/img/bg.jpg";

/** Full-viewport, heavily blurred photo canvas behind every page (decorative). */
export function AppCanvas() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Image
        src={bg}
        alt=""
        fill
        priority
        sizes="100vw"
        placeholder="blur"
        className="scale-110 object-cover"
        style={{ filter: "blur(32px) saturate(1.1)" }}
      />
      <div className="absolute inset-0" style={{ background: "var(--canvas-overlay)" }} />
      <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/10 dark:from-black/20" />
    </div>
  );
}
