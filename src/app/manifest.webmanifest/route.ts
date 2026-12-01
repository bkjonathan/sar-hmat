import { defaultLanguage } from "@/i18n/messages";
import { localizedManifest } from "../app-manifest";

export const dynamic = "force-static";

export function GET() {
  return Response.json(localizedManifest(defaultLanguage), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
