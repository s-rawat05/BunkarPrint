import type { Metadata } from "next";

import { AboutView } from "@/components/about/about-view";

export const metadata: Metadata = {
  title: "Method & results",
  description:
    "How BunkarPrint fingerprints handloom cloth from its thread-level texture, the evaluation results (real and synthetic, kept apart), prior art, limitations and credits.",
};

export default function AboutPage() {
  return <AboutView />;
}
