"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { labels } from "./labels";
import {
  appMetadata,
  defaultLanguage,
  type Language,
  type Message,
  messages,
  pageTitles,
} from "./messages";

const storageKey = "sarhmat-language";
export function storedLanguage(): Language | undefined {
  try {
    const value = localStorage.getItem(storageKey);
    return value === "en" || value === "my" ? value : undefined;
  } catch {
    return undefined;
  }
}

const LanguageContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
}>({ language: defaultLanguage, setLanguage: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const metadata = appMetadata[language];
  // The guide and legal pages name themselves in the tab, even before hydration.
  const page = pageTitles[usePathname()?.replace(/\/$/, "") ?? ""];
  const title = page
    ? `${page[language]} · ${metadata.shortTitle}`
    : metadata.title;

  useEffect(() => {
    const saved = storedLanguage();
    if (saved) setLanguage(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = useCallback((value: Language) => {
    setLanguage(value);
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // Keep the selected language in memory when storage is unavailable.
    }
  }, []);

  return (
    <LanguageContext value={{ language, setLanguage: changeLanguage }}>
      <title>{title}</title>
      <meta name="description" content={metadata.description} />
      <meta name="apple-mobile-web-app-title" content={metadata.shortTitle} />
      <link rel="manifest" href={metadata.manifest} />
      {children}
    </LanguageContext>
  );
}

export function useLanguage() {
  const { language, setLanguage } = useContext(LanguageContext);

  function t(key: Message, values?: Record<string, string>) {
    const text = messages[key][language];
    return values
      ? text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match)
      : text;
  }

  function foodName(food: { name: string; nameEn?: string; english?: string }) {
    const english = food.nameEn || food.english;
    return language === "en" && english ? english : food.name;
  }

  /** "g" and "ml" as symbols; household units as words. */
  function unitName(unit: keyof (typeof labels)["en"]["units"]) {
    return unit === "g" || unit === "kg" || unit === "ml"
      ? unit
      : unit === "l"
        ? "L"
        : labels[language].units[unit];
  }

  return {
    language,
    setLanguage,
    t,
    foodName,
    unitName,
    labels: labels[language],
  };
}
