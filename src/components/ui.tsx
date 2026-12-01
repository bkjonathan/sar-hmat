"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useRef } from "react";
import { useLanguage } from "@/i18n/language";

const paths = {
  today: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M9 20v-6h6v6",
  foods: "M5 3v7a3 3 0 0 0 6 0V3 M8 3v18 M18 3c-2 2-3 5-3 9h4 M19 3v18",
  history: "M4 7h16v13H4z M4 10h16 M8 4v5 M16 4v5 M8 14h2 M14 14h2 M8 17h2",
  settings: "M4 7h16 M4 12h16 M4 17h16 M8 5v4 M16 10v4 M10 15v4",
  plus: "M12 5v14 M5 12h14",
  close: "m6 6 12 12 M6 18 18 6",
  bowl: "M3 12h18a9 9 0 0 1-18 0z M8 21h8 M7 9c0-2 2-2 2-4 M12 9c0-2 2-2 2-4 M17 9c0-2 2-2 2-4",
  bookmark: "M6 4h12v16l-6-4-6 4z",
  sun: "M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z",
  moon: "M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11z",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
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
      <Image src="/Logo.png" width={56} height={56} alt="" unoptimized />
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
  onClose,
  children,
}: {
  title: string;
  open?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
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
      className="panel"
      aria-labelledby="panel-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="panel-header">
        <h2 id="panel-title">{title}</h2>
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
