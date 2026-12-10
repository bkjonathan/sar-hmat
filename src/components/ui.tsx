"use client";

import Image from "next/image";
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { Nutrients } from "@/domain/model";
import { displayNumber } from "@/domain/nutrition";
import { useLanguage } from "@/i18n/language";

const paths = {
  eye: "M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff:
    "M3 3l18 18M10.5 5.1 12 5c6.3 0 10 7 10 7a19 19 0 0 1-3 3.8M6 6.5A22 22 0 0 0 2 12s3.7 7 10 7c1.6 0 3.2-.5 4.6-1.3",
  today: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M9 20v-6h6v6",
  diary: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M9 20v-6h6v6",
  menu: "M3 5h18v15H3z M3 10h18 M8 3v4 M16 3v4 M9 10v10 M15 10v10",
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
  chevronDown: "m6 9 6 6 6-6",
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
  back: "m15 6-6 6 6 6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  key: "M14.5 9.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM13.2 12.7 21 20.5M17.5 17l2-2M15.5 15l1.5-1.5",
  download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14",
  logout: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  sparkle:
    "M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7ZM19 3v4M17 5h4",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  chart: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  swap: "M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.3M12 17h.01",
  create:
    "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM12 8v8M8 12h8",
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
    <a className="brand" href="#diary" aria-label={t("brandHome")}>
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

const UnsavedContext = createContext<((unsaved: boolean) => void) | null>(null);

/**
 * Tells the surrounding Panel whether this form differs from how it opened,
 * so closing it with Esc or ✕ asks first. `state` is everything the form edits.
 */
export function useUnsaved(state: unknown) {
  const report = useContext(UnsavedContext);
  const current = JSON.stringify(state);
  const [first] = useState(current);
  const unsaved = current !== first;
  // Layout effects commit with the keystroke, so an Esc right after typing
  // already sees the change.
  useLayoutEffect(() => {
    report?.(unsaved);
  }, [report, unsaved]);
  useLayoutEffect(() => () => report?.(false), [report]);
}

export function Panel({
  title,
  open = true,
  className,
  unsaved: unsavedProp = false,
  onClose,
  children,
}: {
  title: string;
  open?: boolean;
  className?: string;
  /** Ask before Esc or ✕ closes it. Forms inside can also use useUnsaved. */
  unsaved?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reported, setReported] = useState(false);
  const [asking, setAsking] = useState(false);
  const unsaved = unsavedProp || reported;
  const requestClose = () => (unsaved ? setAsking(true) : onClose());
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
        requestClose();
      }}
      onKeyDown={(event) => {
        // Chrome may skip a preventable "cancel" without recent user input,
        // so with unsaved changes Esc is handled before it becomes one.
        if (event.key !== "Escape" || event.defaultPrevented || !unsaved)
          return;
        event.preventDefault();
        if (asking) setAsking(false);
        else requestClose();
      }}
    >
      <header className="panel-header">
        <span className="panel-grabber" aria-hidden="true" />
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t("close")}
          onClick={requestClose}
        >
          <Icon name="close" />
        </button>
      </header>
      {asking && (
        <div className="callout stack discard-confirm" role="alert">
          <p>{t("discardChanges")}</p>
          <div className="actions">
            <button className="danger" type="button" onClick={onClose}>
              {t("discard")}
            </button>
            <button
              className="secondary"
              type="button"
              // biome-ignore lint/a11y/noAutofocus: The safe choice takes focus so Enter or a second Esc keeps the draft.
              autoFocus
              onClick={() => setAsking(false)}
            >
              {t("keepEditing")}
            </button>
          </div>
        </div>
      )}
      <UnsavedContext value={setReported}>{children}</UnsavedContext>
    </dialog>
  );
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: IconName }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: A fieldset would add a visible legend; a labelled group of toggle buttons matches the iOS segmented control.
    <div
      className={className ? `segmented ${className}` : "segmented"}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={option.value === value}
          title={option.icon && option.label}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? (
            <>
              <Icon name={option.icon} />
              <span className="visually-hidden">{option.label}</span>
            </>
          ) : (
            option.label
          )}
        </button>
      ))}
    </div>
  );
}

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  /** Consecutive options with the same group are listed under one heading. */
  group?: string;
};

// Long lists (time zones, every slot in a week) get a filter box.
const searchThreshold = 12;
const sheetQuery = "(max-width: 880px)";
const matchText = (text: string) =>
  text.toLocaleLowerCase().replace(/[\s_/·-]+/g, " ");
const optionText = <T extends string | number>(option: SelectOption<T>) =>
  option.group ? `${option.group} · ${option.label}` : option.label;

/**
 * The app's single picker. A labelled trigger opens a listbox that is anchored
 * to the field on wide screens and slides up as a sheet on phones. It follows
 * the WAI-ARIA select-only combobox pattern: arrows, Home/End, Page keys,
 * type-ahead, Enter to choose and Escape to dismiss.
 */
export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder,
  required,
  disabled,
  searchable,
  inline,
}: {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Shown when `value` matches no option. */
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Defaults to on for lists longer than a dozen options. */
  searchable?: boolean;
  /** Compact layout for a settings row (`.inline-field`). */
  inline?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  const labelId = `${id}label`;
  const listId = `${id}list`;
  const optionId = (index: number) => `${id}option${index}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const dismissedAt = useRef(0);
  const typed = useRef({ text: "", at: 0 });
  const [host, setHost] = useState<Element>();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [invalid, setInvalid] = useState(false);

  const selected = options.find((option) => option.value === value);
  const canSearch = searchable ?? options.length > searchThreshold;
  const needle = matchText(query.trim());
  const visible = needle
    ? options.filter((option) =>
        matchText(`${optionText(option)} ${option.value}`).includes(needle),
      )
    : options;

  function openList(start: "selected" | "first" | "last" = "selected") {
    if (disabled || !options.length) return;
    const current = options.findIndex((option) => option.value === value);
    setQuery("");
    setActive(
      start === "first"
        ? 0
        : start === "last"
          ? options.length - 1
          : Math.max(0, current),
    );
    // A modal <dialog> makes everything outside it inert, so the list has to
    // live inside the nearest dialog; it still renders in the top layer.
    setHost(triggerRef.current?.closest("dialog") ?? document.body);
    setOpen(true);
  }

  function close(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  function choose(option: SelectOption<T> | undefined) {
    if (!option) return;
    setInvalid(false);
    if (option.value !== value) onChange(option.value);
    close();
  }

  // First option after the active one whose label starts with what was typed.
  function typeAhead(key: string, from: number) {
    const now = performance.now();
    const text = (now - typed.current.at < 700 ? typed.current.text : "") + key;
    typed.current = { text, at: now };
    const prefix = matchText(text);
    const step = text.length === 1 ? 1 : 0;
    for (let offset = 0; offset < visible.length; offset++) {
      const index = (from + step + offset) % visible.length;
      if (matchText(visible[index].label).startsWith(prefix)) return index;
    }
    return -1;
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: Runs once per opening; placement reads live layout.
  useEffect(() => {
    const popover = popoverRef.current;
    const trigger = triggerRef.current;
    const list = listRef.current;
    if (!open || !popover || !trigger || !list) return;

    const place = () => {
      const viewport = window.visualViewport;
      const width = window.innerWidth;
      const height = window.innerHeight;
      popover.style.setProperty(
        "--select-keyboard",
        `${Math.max(0, height - (viewport?.height ?? height) - (viewport?.offsetTop ?? 0))}px`,
      );
      const box = trigger.getBoundingClientRect();
      const gap = 6;
      const margin = 10;
      const popWidth = Math.min(Math.max(box.width, 224), width - margin * 2);
      const natural =
        popover.offsetHeight - list.clientHeight + list.scrollHeight;
      const below = height - box.bottom - gap - margin;
      const above = box.top - gap - margin;
      const down = below >= Math.min(natural, 260) || below >= above;
      popover.dataset.placement = down ? "below" : "above";
      popover.style.setProperty(
        "--select-left",
        `${Math.min(Math.max(box.left, margin), width - popWidth - margin)}px`,
      );
      popover.style.setProperty("--select-width", `${popWidth}px`);
      popover.style.setProperty(
        "--select-max-height",
        `${Math.max(160, Math.min(down ? below : above, 420))}px`,
      );
      popover.style.setProperty(
        "--select-top",
        down ? `${box.bottom + gap}px` : "auto",
      );
      popover.style.setProperty(
        "--select-bottom",
        down ? "auto" : `${height - box.top + gap}px`,
      );
    };

    if (!popover.matches(":popover-open")) popover.showPopover();
    place();
    const typing =
      canSearch &&
      !window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia(sheetQuery).matches;
    (typing ? searchRef.current : list)?.focus({ preventScroll: true });
    document
      .getElementById(optionId(active))
      ?.scrollIntoView({ block: "center" });

    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "closed") return;
      dismissedAt.current = performance.now();
      const focus = document.activeElement;
      close(!focus || focus === document.body || popover.contains(focus));
    };
    const reposition = (event: Event) => {
      if (event.target instanceof Node && popover.contains(event.target))
        return;
      place();
    };
    popover.addEventListener("toggle", onToggle);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    return () => {
      popover.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
    };
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Follows the highlighted option only.
  useEffect(() => {
    if (open)
      document
        .getElementById(optionId(active))
        ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function onTriggerKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (open || disabled) return;
    const key = event.key;
    if (
      key === "ArrowDown" ||
      key === "ArrowUp" ||
      key === "Home" ||
      key === "End"
    ) {
      event.preventDefault();
      openList(key === "Home" ? "first" : key === "End" ? "last" : "selected");
    } else if (
      key.length === 1 &&
      key !== " " &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      event.preventDefault();
      openList();
      if (canSearch) setQuery(key);
      else {
        const current = options.findIndex((option) => option.value === value);
        const index = typeAhead(key, Math.max(0, current));
        if (index >= 0) setActive(index);
      }
    }
  }

  function onListKey(event: KeyboardEvent<HTMLDivElement>) {
    const inSearch = event.target === searchRef.current;
    const last = visible.length - 1;
    const move = (index: number) => {
      event.preventDefault();
      setActive(Math.min(Math.max(index, 0), Math.max(last, 0)));
    };
    switch (event.key) {
      case "ArrowDown":
        return move(active + 1);
      case "ArrowUp":
        return move(active - 1);
      case "PageDown":
        return move(active + 8);
      case "PageUp":
        return move(active - 8);
      case "Home":
        return inSearch ? undefined : move(0);
      case "End":
        return inSearch ? undefined : move(last);
      case "Enter":
        event.preventDefault();
        return choose(visible[active]);
      case " ":
        if (inSearch) return;
        event.preventDefault();
        return choose(visible[active]);
      case "Escape":
        // Keep the surrounding dialog open; only the list closes.
        event.preventDefault();
        event.stopPropagation();
        return close();
      case "Tab":
        event.preventDefault();
        return close();
    }
    if (
      !inSearch &&
      event.key.length === 1 &&
      !event.metaKey &&
      !event.ctrlKey
    ) {
      const index = typeAhead(event.key, active);
      if (index >= 0) move(index);
    }
  }

  // Consecutive options sharing a group render together under its heading.
  const chunks: { group?: string; items: number[] }[] = [];
  visible.forEach((option, index) => {
    const tail = chunks.at(-1);
    if (tail && tail.group === option.group) tail.items.push(index);
    else chunks.push({ group: option.group, items: [index] });
  });

  const list = (
    // biome-ignore lint/a11y/noStaticElementInteractions: One handler serves the search box and the listbox inside; a container role would announce an extra dialog.
    <div
      ref={popoverRef}
      popover="auto"
      className="select-popover"
      onKeyDown={onListKey}
    >
      <div className="select-sheet-header" aria-hidden="true">
        <span className="select-grabber" />
        <strong>{label}</strong>
      </div>
      {canSearch && (
        <div className="select-search">
          <Icon name="search" />
          <input
            ref={searchRef}
            type="search"
            enterKeyHint="done"
            autoComplete="off"
            spellCheck={false}
            aria-label={t("selectSearch")}
            placeholder={t("selectSearch")}
            aria-controls={listId}
            aria-activedescendant={
              visible.length ? optionId(active) : undefined
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
          />
        </div>
      )}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        tabIndex={-1}
        className="select-list"
        aria-labelledby={labelId}
        aria-activedescendant={visible.length ? optionId(active) : undefined}
      >
        {chunks.map((chunk) => {
          const options = chunk.items.map((index) => {
            const option = visible[index];
            const isSelected = option.value === value;
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: The popover handles keys for every option through aria-activedescendant.
              <div
                key={String(option.value)}
                id={optionId(index)}
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                data-value={String(option.value)}
                data-active={index === active || undefined}
                className="select-option"
                onPointerMove={() => index !== active && setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                <span className="select-check" aria-hidden="true">
                  {isSelected && <Icon name="check" />}
                </span>
                <span className="select-option-label">{option.label}</span>
              </div>
            );
          });
          const key = `${chunk.group ?? ""}${chunk.items[0]}`;
          if (!chunk.group)
            return (
              <div key={key} role="presentation" className="select-chunk">
                {options}
              </div>
            );
          const groupId = `${id}group${chunk.items[0]}`;
          return (
            // biome-ignore lint/a11y/useSemanticElements: A listbox may only contain options and groups; <fieldset> is not allowed there.
            <div
              key={key}
              role="group"
              aria-labelledby={groupId}
              className="select-chunk"
            >
              <div
                id={groupId}
                role="presentation"
                className="select-group-label"
              >
                {chunk.group}
              </div>
              {options}
            </div>
          );
        })}
        {!visible.length && (
          <p className="select-empty">{t("selectNoMatches")}</p>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={inline ? "inline-field select-field" : "field select-field"}
    >
      <label
        id={labelId}
        htmlFor={`${id}trigger`}
        className={inline ? "row-label" : undefined}
      >
        {label}
      </label>
      <button
        ref={triggerRef}
        id={`${id}trigger`}
        type="button"
        role="combobox"
        className="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        data-value={String(value)}
        data-placeholder={!selected || undefined}
        onKeyDown={onTriggerKey}
        onClick={() => {
          if (open) return close();
          // A click on the trigger also light-dismisses the open list; don't
          // reopen it straight away.
          if (performance.now() - dismissedAt.current < 250) return;
          openList();
        }}
      >
        <span className="select-value">
          {selected ? optionText(selected) : (placeholder ?? "")}
        </span>
        <Icon name="chevronDown" />
      </button>
      {required && (
        <input
          className="select-validity"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={selected ? String(value) : ""}
          onChange={() => {}}
          onInvalid={(event) => {
            event.preventDefault();
            setInvalid(true);
            triggerRef.current?.focus();
          }}
        />
      )}
      {open && host && createPortal(list, host)}
    </div>
  );
}

/** "120 kcal · 8 g protein", with a dash for an unknown value. */
export function Nutrition({
  value,
}: {
  value: Pick<Nutrients, "kcal" | "protein">;
}) {
  const { t } = useLanguage();
  return (
    <span className="macro">
      {displayNumber(value.kcal)} kcal · {displayNumber(value.protein)}{" "}
      {t("gramsProtein")}
    </span>
  );
}
