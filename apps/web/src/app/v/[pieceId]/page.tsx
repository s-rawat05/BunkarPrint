import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/site/page-shell";
import { RouteFallback } from "@/components/verify/parts";
import { PieceView } from "@/components/verify/piece-view";

export const metadata: Metadata = {
  title: "Registered piece",
  description: "A BunkarPrint tag. Scanning the QR alone proves nothing — photograph the cloth through the tag window to verify.",
};

export default function PiecePage() {
  // Cache Components: PieceView reads [pieceId] with useParams() and the shared header reads
  // usePathname(); on a dynamic route both are request-time data, so the whole shell sits in Suspense.
  return (
    <Suspense fallback={<RouteFallback />}>
      <PageShell narrow>
        <PieceView />
      </PageShell>
    </Suspense>
  );
}
