"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { useLanguage } from "@/i18n/language";

const paths = {
  eye: "M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff:
    "M3 3l18 18M10.5 5.1 12 5c6.3 0 10 7 10 7a19 19 0 0 1-3 3.8M6 6.5A22 22 0 0 0 2 12s3.7 7 10 7c1.6 0 3.2-.5 4.6-1.3",
  today: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M9 20v-6h6v6",
  foods: "M5 3v7a3 3 0 0 0 6 0V3 M8 3v18 M18 3c-2 2-3 5-3 9h4 M19 3v18",
  week: "M3 5h18v15H3z M3 10h18 M8 3v4 M16 3v4 M9 10v10 M15 10v10",
  history: "M4 7h16v13H4z M4 10h16 M8 4v5 M16 4v5 M8 14h2 M14 14h2 M8 17h2",
  settings: "M4 7h16 M4 12h16 M4 17h16 M8 5v4 M16 10v4 M10 15v4",
  plus: "M12 5v14 M5 12h14",
  close: "m6 6 12 12 M6 18 18 6",
  bowl: "M3 12h18a9 9 0 0 1-18 0z M8 21h8 M7 9c0-2 2-2 2-4 M12 9c0-2 2-2 2-4 M17 9c0-2 2-2 2-4",
  bookmark: "M6 4h12v16l-6-4-6 4z",
  sun: "M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z",
  moon: "M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11z",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a16 16 0 0 1 0 18 16 16 0 0 1 0-18Z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  chevron: "m9 6 6 6-6 6",
  mail: "M4 6h16v12H4z M4 7l8 6 8-6",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.7 4.3L20 20",
  flame:
    "M12 22a7 7 0 0 0 7-7c0-4-2-6-3-7-.1 3-2 3.5-2 3.5C14 6 11 3 10 2c1 5-5 7.5-5 13a7 7 0 0 0 7 7Z",
  seed: "M5 19c1-5 4-8 9-11M7 16C6 8 11 4 20 4c0 8-4 13-13 12Z",
  box: "M4 8l8-4 8 4v9l-8 4-8-4V8Zm0 0 8 4 8-4m-8 4v9",
  cloud: "M7 17h11a4 4 0 1 0-.6-7.95 5.5 5.5 0 0 0-10.8 1A3.5 3.5 0 0 0 7 17Z",
  person:
    "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  install: "M12 3v11m-4-4 4 4 4-4M4 14v6h16v-6",
};
export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="icon"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Brand() {
  const { language, t } = useLanguage();
  return (
    <a className="brand" href="#today" aria-label={t("brandHome")}>
      <Image
        src="/app-icon-192.png"
        width={48}
        height={48}
        alt=""
        unoptimized
      />
      <span>
        <strong>{t("brand")}</strong>
        {language === "my" && <small lang="en">SarHmat</small>}
      </span>
    </a>
  );
}

export function Panel({
  title,
  open = true,
  className,
  onClose,
  children,
}: {
  title: string;
  open?: boolean;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    const viewport = window.visualViewport;
    const fit = () => {
      if (!viewport) return;
      dialog.style.setProperty("--keyboard-height", `${viewport.height}px`);
      dialog.style.setProperty(
        "--keyboard-inset",
        `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`,
      );
    };
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      dialog.close();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={className ? `panel ${className}` : "panel"}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="panel-header">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("close")}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
