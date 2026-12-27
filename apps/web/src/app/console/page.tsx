import { Overview } from "@/components/console/overview";

// Rendered only after the client-side cooperative-key gate in the console layout.
export const instant = false;

export default function ConsoleOverviewPage() {
  return <Overview />;
}
