import type { MetadataRoute } from "next";
import { appMetadata, type Language } from "@/i18n/messages";
import { appIconFiles, pwaThemeColor } from "./pwa-assets";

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
    background_color: pwaThemeColor,
    theme_color: pwaThemeColor,
    icons: appIconFiles.map(({ path, size, purpose }) => ({
      src: path,
      sizes: `${size}x${size}`,
      type: "image/png",
      purpose,
    })),
  };
}
