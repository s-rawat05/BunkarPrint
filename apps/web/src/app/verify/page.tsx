import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/site/page-shell";
import { PageSkeleton } from "@/components/verify/parts";
import { VerifyView } from "@/components/verify/verify-view";

export const metadata: Metadata = {
  title: "Verify a piece",
  description: "Photograph the cloth through the BunkarPrint tag window to check it against the registered fingerprint.",
};

export default function VerifyPage() {
  return (
    <PageShell narrow>
      {/* VerifyView reads ?piece= with useSearchParams, so it must sit inside Suspense (Cache Components). */}
      <Suspense fallback={<PageSkeleton />}>
        <VerifyView />
      </Suspense>
    </PageShell>
  );
}
