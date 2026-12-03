import type { Metadata, Viewport } from "next";
import { ErrorBoundary } from "@/components/error-boundary";
import { PwaProvider } from "@/components/pwa";
import { LanguageProvider } from "@/i18n/language";
import { defaultLanguage } from "@/i18n/messages";
import { appleStartupImages, appleTouchIcons } from "./pwa-assets";
import "./globals.css";

export const metadata: Metadata = {
  icons: {
    icon: { url: "/app-icon.svg", type: "image/svg+xml", sizes: "any" },
    apple: appleTouchIcons.map(({ path, size }) => ({
      url: path,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    startupImage: appleStartupImages.map(({ url, media }) => ({ url, media })),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLanguage}>
      <body>
        <LanguageProvider>
          <PwaProvider>
            <ErrorBoundary>{children}</ErrorBoundary>
          </PwaProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
