import type { MetadataRoute } from "next";
import { defaultLanguage } from "@/i18n/messages";
import { localizedManifest } from "./app-manifest";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return localizedManifest(defaultLanguage);
}
