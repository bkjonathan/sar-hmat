import type { Metadata, Viewport } from "next";
import { PwaProvider } from "@/components/pwa";
import { LanguageProvider } from "@/i18n/language";
import { defaultLanguage } from "@/i18n/messages";
import {
  appleStartupImages,
  appleTouchIcons,
  pwaThemeColor,
} from "./pwa-assets";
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
    { media: "(prefers-color-scheme: light)", color: pwaThemeColor },
    { media: "(prefers-color-scheme: dark)", color: "#171418" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLanguage}>
      <body>
        <LanguageProvider>
          <PwaProvider>{children}</PwaProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
