import { Suspense } from "react";

import { PieceDetail } from "@/components/console/piece-detail";

export const instant = false;

export default function PieceDetailPage() {
  return (
    <Suspense fallback={<div className="skeleton h-64 rounded-3xl" />}>
      <PieceDetail />
    </Suspense>
  );
}
