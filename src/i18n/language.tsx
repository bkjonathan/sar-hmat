"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Food } from "@/domain/nutrition";
import { labels } from "./labels";
import {
  appMetadata,
  defaultLanguage,
  type Language,
  type Message,
  messages,
} from "./messages";

const storageKey = "sarhmat-language";
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
}>({ language: defaultLanguage, setLanguage: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const metadata = appMetadata[language];

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "en" || saved === "my") setLanguage(saved);
    } catch {
      // The language can still be changed for this session.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function changeLanguage(value: Language) {
    setLanguage(value);
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      // Keep the selected language in memory when storage is unavailable.
    }
  }

  return (
    <LanguageContext value={{ language, setLanguage: changeLanguage }}>
      <title>{metadata.title}</title>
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

  function foodName(food: Food) {
    return language === "en" && food.english ? food.english : food.name;
  }

  return { language, setLanguage, t, foodName, labels: labels[language] };
}
