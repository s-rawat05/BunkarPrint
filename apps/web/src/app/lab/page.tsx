import type { Metadata } from "next";

import { LabView } from "@/components/lab/lab-view";

export const metadata: Metadata = {
  title: "Lab",
  description: "Compare two photos of tagged cloth, inspect the experimental weave-regularity score, or generate a synthetic test pair.",
};

export default function LabPage() {
  return <LabView />;
}
