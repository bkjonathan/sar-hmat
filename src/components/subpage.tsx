"use client";

import { type ReactNode, useEffect, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { legalDocuments } from "@/legal/documents";
import { LanguageSwitch } from "./language-switch";
import { Icon } from "./ui";

export type DocumentPage = "guide" | "terms" | "privacy";

const documentIcons = {
  guide: { icon: "help", tone: "blue" },
  terms: { icon: "bookmark", tone: "gray" },
  privacy: { icon: "lock", tone: "green" },
} as const;

/** Pages opened from Settings carry ?from=settings so Back returns there. */
function useFromSettings() {
  const [fromSettings, setFromSettings] = useState(false);
  useEffect(() => {
    setFromSettings(
      new URLSearchParams(window.location.search).get("from") === "settings",
    );
  }, []);
  return fromSettings;
}

function documentHref(page: DocumentPage, fromSettings: boolean) {
  return `/${page}${fromSettings ? "?from=settings" : ""}`;
}

/** Guide, terms and privacy as Settings-style rows. */
export function DocumentLinks({
  exclude,
  fromSettings = false,
}: {
  exclude?: DocumentPage;
  fromSettings?: boolean;
}) {
  const { language, t } = useLanguage();
  const titles = {
    guide: t("userGuide"),
    terms: legalDocuments.terms[language].title,
    privacy: legalDocuments.privacy[language].title,
  };
  return (
    <div className="list">
      {(["guide", "terms", "privacy"] as const)
        .filter((page) => page !== exclude)
        .map((page) => (
          <a
            key={page}
            className="row row-button"
            href={documentHref(page, fromSettings)}
          >
            <span className="row-icon" data-tone={documentIcons[page].tone}>
              <Icon name={documentIcons[page].icon} />
            </span>
            <span className="row-label">{titles[page]}</span>
            <Icon name="chevron" />
          </a>
        ))}
    </div>
  );
}

/** The frame shared by the guide and legal pages, matching Settings. */
export function DocumentFrame({
  page,
  title,
  updated,
  children,
}: {
  page: DocumentPage;
  title: string;
  updated: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const fromSettings = useFromSettings();
  return (
    <main className="subpage">
      <header className="subpage-bar" id="top">
        <a className="back-link" href={fromSettings ? "/#settings" : "/"}>
          <Icon name="back" />
          {fromSettings ? t("settings") : t("backToApp")}
        </a>
        <LanguageSwitch />
      </header>
      <header className="subpage-heading">
        <h1>{title}</h1>
        <p className="muted">{updated}</p>
      </header>
      <div className="settings subpage-body">
        {children}
        <section className="group">
          <h2 className="group-title">{t("helpAndLegal")}</h2>
          <DocumentLinks exclude={page} fromSettings={fromSettings} />
        </section>
      </div>
    </main>
  );
}
