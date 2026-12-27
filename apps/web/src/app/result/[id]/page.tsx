import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/site/page-shell";
import { RouteFallback } from "@/components/verify/parts";
import { ResultView } from "@/components/verify/result-view";

export const metadata: Metadata = {
  title: "Verification result",
  description: "Does the cloth match the fingerprint registered for this BunkarPrint tag?",
};

export default function ResultPage() {
  // Cache Components: ResultView reads [id] with useParams() and the shared header reads
  // usePathname(); on a dynamic route both are request-time data, so the whole shell sits in Suspense.
  return (
    <Suspense fallback={<RouteFallback />}>
      <PageShell narrow>
        <ResultView />
      </PageShell>
    </Suspense>
  );
}
