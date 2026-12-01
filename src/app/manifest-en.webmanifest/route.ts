import { localizedManifest } from "../app-manifest";

export const dynamic = "force-static";

export function GET() {
  return Response.json(localizedManifest("en"), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
