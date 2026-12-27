import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BunkarPrint — verify handwoven cloth",
    short_name: "BunkarPrint",
    description: "Every handwoven piece already has a fingerprint. Verify cloth, not just the QR code.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#e3f0dc",
    theme_color: "#e3f0dc",
    lang: "en-IN",
    categories: ["shopping", "utilities", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Verify a piece", url: "/verify", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}
