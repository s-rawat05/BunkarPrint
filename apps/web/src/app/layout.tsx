import type { Metadata, Viewport } from "next";

import { Providers } from "@/components/providers";
import { AppCanvas } from "@/components/site/app-canvas";
import { PRE_PAINT_SCRIPT } from "@/lib/prepaint";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "BunkarPrint — every handwoven piece already has a fingerprint", template: "%s · BunkarPrint" },
  description:
    "Verify handloom cloth by its own thread-level texture. A copied QR tag moved onto a fake still scans — but the cloth underneath won't match.",
  applicationName: "BunkarPrint",
  appleWebApp: { capable: true, title: "BunkarPrint", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#e3f0dc",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body>
        <AppCanvas />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
