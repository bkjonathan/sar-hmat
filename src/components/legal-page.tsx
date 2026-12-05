"use client";

import { useLanguage } from "@/i18n/language";
import { type LegalKind, legalDocuments } from "@/legal/documents";
import { DocumentFrame } from "./subpage";

export function LegalPage({ kind }: { kind: LegalKind }) {
  const { language } = useLanguage();
  const document = legalDocuments[kind][language];
  return (
    <DocumentFrame
      page={kind}
      title={document.title}
      updated={document.updated}
    >
      <p className="subpage-intro">{document.intro}</p>
      {document.sections.map((section) => (
        <section key={section.heading} className="group">
          <h2 className="group-title">{section.heading}</h2>
          <div className="card prose">
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
    </DocumentFrame>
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
