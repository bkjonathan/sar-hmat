import type { MetadataRoute } from "next";
import { appMetadata, type Language } from "@/i18n/messages";

export function localizedManifest(language: Language): MetadataRoute.Manifest {
  const metadata = appMetadata[language];
  return {
    id: "/",
    name: metadata.title,
    short_name: metadata.shortTitle,
    description: metadata.description,
    lang: language,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fdf7eb",
    theme_color: "#fdf7eb",
    icons: [
      {
        src: "/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
