"use client";

import { Fragment, type ReactNode, useEffect, useState } from "react";
import { type GuideBlock, guideDocuments } from "@/guide/content";
import { useLanguage } from "@/i18n/language";
import { DocumentFrame } from "./subpage";
import { Icon } from "./ui";

const inlinePattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/;

/** Renders the guide's **bold** and [text](href) markup. */
function Inline({ text }: { text: string }) {
  let offset = 0;
  const parts: ReactNode[] = [];
  for (const part of text.split(inlinePattern)) {
    const key = offset;
    offset += part.length;
    if (!part) continue;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (part.startsWith("**") && part.endsWith("**"))
      parts.push(<strong key={key}>{part.slice(2, -2)}</strong>);
    else if (link)
      parts.push(
        <a key={key} href={link[2]}>
          {link[1]}
        </a>,
      );
    else parts.push(<Fragment key={key}>{part}</Fragment>);
  }
  return <>{parts}</>;
}

function Block({ block, origin }: { block: GuideBlock; origin: string }) {
  const fill = (text: string) => text.replaceAll("{origin}", origin);
  switch (block.type) {
    case "p":
      return (
        <p>
          <Inline text={fill(block.text)} />
        </p>
      );
    case "h3":
      return <h3>{block.text}</h3>;
    case "steps":
    case "list": {
      const items = block.items.map((item) => (
        <li key={item}>
          <Inline text={fill(item)} />
        </li>
      ));
      return block.type === "steps" ? (
        <ol className="guide-steps">{items}</ol>
      ) : (
        <ul className="guide-list">{items}</ul>
      );
    }
    case "tip":
    case "note":
      return (
        <aside className="guide-callout" data-kind={block.type}>
          <Inline text={fill(block.text)} />
        </aside>
      );
  }
}

function blockKey(block: GuideBlock) {
  return `${block.type}:${"text" in block ? block.text : block.items[0]}`;
}

export function GuidePage() {
  const { language } = useLanguage();
  const guide = guideDocuments[language];
  // The connector address is this site's own; it is only known in the browser.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <DocumentFrame page="guide" title={guide.title} updated={guide.updated}>
      <p className="subpage-intro">{guide.intro}</p>
      <nav className="group" aria-labelledby="guide-contents">
        <h2 className="group-title" id="guide-contents">
          {guide.contents}
        </h2>
        <ol className="list guide-contents">
          {guide.sections.map((section) => (
            <li key={section.id}>
              <a className="row row-button" href={`#${section.id}`}>
                <span className="row-label">{section.heading}</span>
                <Icon name="chevron" />
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {guide.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="group guide-section"
          aria-labelledby={`${section.id}-heading`}
        >
          <h2 className="group-title" id={`${section.id}-heading`}>
            {section.heading}
          </h2>
          <div className="card prose">
            {section.blocks.map((block) => (
              <Block key={blockKey(block)} block={block} origin={origin} />
            ))}
          </div>
          <a className="group-footer guide-top" href="#top">
            ↑ {guide.backToTop}
          </a>
        </section>
      ))}
    </DocumentFrame>
  );
}
