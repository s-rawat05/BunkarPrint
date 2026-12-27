import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ConsoleShell } from "@/components/console/console-shell";

export const metadata: Metadata = { title: "Cooperative console" };

// The console is gated client-side by the cooperative key and withholds its pages until the key is
// accepted, so instant-navigation validation of the (unrendered) child segments does not apply here.
export const instant = false;

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
