import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "စားမှတ် · SarHmat",
    short_name: "စားမှတ်",
    description: "နေ့စဉ် စားသောက်မှတ်တမ်း",
    lang: "my",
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
