"use client";

import { useId } from "react";
import { useLanguage } from "@/i18n/language";
import type { Language } from "@/i18n/messages";
import { Icon } from "./ui";

const options = { my: "မြန်မာ", en: "English" } as const;

export function LanguageSwitch({
  onChange,
}: {
  onChange?: (language: Language) => void;
}) {
  const { language, setLanguage, t } = useLanguage();
  const name = useId();

  return (
    <div
      className="language-switch"
      role="radiogroup"
      aria-label={t("language")}
      data-language={language}
    >
      <Icon name="globe" />
      <div className="language-options">
        {(["my", "en"] as const).map((option) => (
          <label key={option} lang={option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={language === option}
              onChange={() => {
                if (onChange) onChange(option);
                else setLanguage(option);
              }}
            />
            <span>{options[option]}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
