"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/i18n/language";
import { Icon } from "./ui";

export type Notice = { id: number; message: string; undo?: () => void };

// Long enough to read, and to reach Undo. Hover or keyboard focus pauses it.
const duration = 6000;
const undoDuration = 10_000;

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
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const held = focused || hovered;
  useEffect(() => {
    if (!notice || held) return;
    const timer = window.setTimeout(
      onDone,
      notice.undo ? undoDuration : duration,
    );
    return () => window.clearTimeout(timer);
  }, [notice, held, onDone]);
  useEffect(() => {
    if (!notice) {
      setFocused(false);
      setHovered(false);
    }
  }, [notice]);
  return (
    <output className="toast-region">
      {notice && (
        // biome-ignore lint/a11y/noStaticElementInteractions: Focus and hover only pause the timer so the Undo button stays reachable; the buttons inside carry the actions.
        <div
          key={notice.id}
          className="toast"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPointerEnter={(event) =>
            event.pointerType === "mouse" && setHovered(true)
          }
          onPointerLeave={() => setHovered(false)}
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
