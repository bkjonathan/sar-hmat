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

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "en" || saved === "my") setLanguage(saved);
    } catch {
      // The language can still be changed for this session.
    }
  }, []);

  useEffect(() => {
    const metadata = appMetadata[language];
    document.documentElement.lang = language;
    document.title = metadata.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", metadata.description);
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute("content", metadata.shortTitle);
    document
      .querySelector('link[rel="manifest"]')
      ?.setAttribute("href", metadata.manifest);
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

export function LanguageSelect() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <label className="field language-select">
      {t("language")}
      <select
        value={language}
        onChange={(event) =>
          setLanguage(event.target.value === "en" ? "en" : "my")
        }
      >
        <option value="my" lang="my">
          မြန်မာ
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </label>
  );
}
