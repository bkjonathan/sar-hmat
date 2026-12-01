import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "စားမှတ် · SarHmat",
  description: "နေ့စဉ် စားသောက်မှတ်တမ်း",
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "စားမှတ်", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#fdf7eb",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="my">
      <body>{children}</body>
    </html>
  );
}
