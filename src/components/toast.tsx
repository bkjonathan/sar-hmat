"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { Icon } from "./ui";

export type Notice = { id: number; message: string; undo?: () => void };

// Long enough to read and reach Undo. Keyboard focus inside pauses it.
const duration = 6000;

/**
 * A single confirmation at the bottom of the screen. The live region stays in
 * the page so screen readers announce each new message.
 */
export function Toast({
  notice,
  onDone,
}: {
  notice?: Notice;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!notice || held) return;
    const timer = window.setTimeout(onDone, duration);
    return () => window.clearTimeout(timer);
  }, [notice, held, onDone]);
  useEffect(() => {
    if (!notice) setHeld(false);
  }, [notice]);
  return (
    <output className="toast-region">
      {notice && (
        // biome-ignore lint/a11y/noStaticElementInteractions: Focus only pauses the timer so the Undo button stays reachable; the buttons inside carry the actions.
        <div
          key={notice.id}
          className="toast"
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <Icon name="check" />
          <span className="toast-message">{notice.message}</span>
          {notice.undo && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                notice.undo?.();
                onDone();
              }}
            >
              {t("undo")}
            </button>
          )}
          <button
            type="button"
            className="toast-close"
            aria-label={t("dismissNotice")}
            onClick={onDone}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </output>
  );
}
