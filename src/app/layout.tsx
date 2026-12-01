import type { Metadata, Viewport } from "next";
import { LanguageProvider } from "@/i18n/language";
import { appMetadata, defaultLanguage } from "@/i18n/messages";
import "./globals.css";

const app = appMetadata[defaultLanguage];

export const metadata: Metadata = {
  title: app.title,
  description: app.description,
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: {
    capable: true,
    title: app.shortTitle,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#fdf7eb",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLanguage}>
      <body>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
