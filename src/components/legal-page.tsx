"use client";

import { useLanguage } from "@/i18n/language";
import { type LegalKind, legalDocuments } from "@/legal/documents";
import { LanguageSwitch } from "./language-switch";

export function LegalPage({ kind }: { kind: LegalKind }) {
  const { language, t } = useLanguage();
  const document = legalDocuments[kind][language];
  const other = kind === "privacy" ? "terms" : "privacy";
  return (
    <main className="legal-page">
      <header className="legal-header">
        <a href="/">{t("backToApp")}</a>
        <LanguageSwitch />
      </header>
      <article>
        <h1>{document.title}</h1>
        <p className="legal-updated">{document.updated}</p>
        <p>{document.intro}</p>
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
      <footer className="legal-footer">
        <a href={`/${other}`}>{legalDocuments[other][language].title}</a>
      </footer>
    </main>
  );
}

/** Links shown wherever people agree to or manage their account. */
export function LegalLinks() {
  const { language } = useLanguage();
  return (
    <span className="legal-links">
      <a href="/terms">{legalDocuments.terms[language].title}</a>
      {" · "}
      <a href="/privacy">{legalDocuments.privacy[language].title}</a>
    </span>
  );
}
