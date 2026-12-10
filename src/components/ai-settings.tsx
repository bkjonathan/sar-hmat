"use client";

import type { Firestore } from "firebase/firestore";
import { useState } from "react";
import { useAccountDocument } from "@/data/account-document";
import { callFunction } from "@/data/call-function";
import { aiErrorMessage } from "@/data/food-suggestions";
import { useLanguage } from "@/i18n/language";
import { Icon } from "./ui";

export type AiStatus = "ready" | "setup" | "unknown";
type AiDocument = {
  ownKey?: boolean;
  keyHint?: string;
  serverAccess?: boolean;
};

// Keep in step with serverDailyLimit in functions/ai-access.js.
const serverDailyLimit = 100;

/** Whether AI requests can run for this account, as far as the client knows. */
export function useAiStatus(database: Firestore, uid: string): AiStatus {
  const status = useAccountDocument<AiDocument>(
    database,
    `users/${uid}/settings/ai`,
  );
  if (!status || status.failed) return "unknown";
  if (status.value?.ownKey || status.value?.serverAccess) return "ready";
  return status.cached ? "unknown" : "setup";
}

export function AiSettings({
  database,
  uid,
  offline,
}: {
  database: Firestore;
  uid: string;
  offline: boolean;
}) {
  const { t } = useLanguage();
  const status = useAccountDocument<AiDocument>(
    database,
    `users/${uid}/settings/ai`,
  );
  const [apiKey, setApiKey] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const value = status?.value;
  const ownKey = Boolean(value?.ownKey);
  const serverAccess = Boolean(value?.serverAccess);
  const disabled = offline || busy || !status || status.failed;

  async function run(endpoint: string, input: object, done?: () => void) {
    setBusy(true);
    setFeedback(undefined);
    try {
      await callFunction(endpoint, input, 20000);
      done?.();
      setFeedback({ text: t("aiSaved"), error: false });
    } catch (cause) {
      setFeedback({
        text: pinError(cause) ?? t(aiErrorMessage(cause, "aiSaveFailed")),
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  function pinError(cause: unknown) {
    // Read the code, not the class: a second copy of the SDK in another chunk
    // would fail instanceof and fall back to a generic message.
    if (typeof cause !== "object" || cause === null) return undefined;
    const { code, message, details } = cause as {
      code?: unknown;
      message?: unknown;
      details?: { remaining?: number; lockedUntil?: number };
    };
    if (code === "functions/permission-denied" && message === "wrong-pin")
      return t("wrongPin", { count: String(details?.remaining ?? 0) });
    if (message === "pin-locked")
      return t("pinLocked", {
        time: new Date(details?.lockedUntil ?? Date.now()).toLocaleTimeString(
          [],
          { hour: "numeric", minute: "2-digit" },
        ),
      });
    return undefined;
  }

  return (
    <>
      <div className="list">
        <output className="row">
          <span
            className="row-icon"
            data-tone={ownKey || serverAccess ? "green" : "gray"}
          >
            <Icon name="sparkle" />
          </span>
          <span className="row-label">
            {!status
              ? t("appLoading")
              : ownKey
                ? t("aiStatusOwn", { hint: value?.keyHint ?? "" })
                : serverAccess
                  ? t("aiStatusServer")
                  : t("aiStatusOff")}
          </span>
        </output>
        <form
          className="row zone-row"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void run("saveGeminiApiKey", { apiKey: apiKey.trim() }, () =>
              setApiKey(""),
            );
          }}
        >
          <span className="row-icon" data-tone="purple">
            <Icon name="key" />
          </span>
          <label className="inline-field">
            <span className="row-label">
              {ownKey ? t("replaceKey") : t("geminiKey")}
            </span>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              maxLength={200}
              required
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
            />
          </label>
          <button
            className="primary compact"
            type="submit"
            disabled={disabled || apiKey.trim().length < 20}
          >
            {t("saveKey")}
          </button>
        </form>
        {ownKey && (
          <button
            type="button"
            className="row row-button destructive"
            disabled={disabled}
            onClick={() => void run("removeGeminiApiKey", {})}
          >
            <span className="row-icon" data-tone="red">
              <Icon name="trash" />
            </span>
            <span className="row-label">{t("removeKey")}</span>
          </button>
        )}
        {serverAccess ? (
          <button
            type="button"
            className="row row-button destructive"
            disabled={disabled}
            onClick={() => void run("disconnectServerGemini", {})}
          >
            <span className="row-icon" data-tone="red">
              <Icon name="link" />
            </span>
            <span className="row-label">{t("disconnectPin")}</span>
          </button>
        ) : (
          <form
            className="row zone-row"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void run("connectServerGemini", { pin }, () => setPin(""));
            }}
          >
            <span className="row-icon" data-tone="blue">
              <Icon name="lock" />
            </span>
            <label className="inline-field">
              <span className="row-label">{t("accessPin")}</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={pin}
                onChange={(event) =>
                  setPin(event.target.value.replace(/\D/g, ""))
                }
              />
            </label>
            <button
              className="primary compact"
              type="submit"
              disabled={disabled || pin.length !== 6}
            >
              {t("connectPin")}
            </button>
          </form>
        )}
      </div>
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={feedback.error ? "group-footer error" : "group-footer"}
        >
          {feedback.text}
        </p>
      )}
      {offline && <p className="group-footer">{t("connectionOffline")}</p>}
      <p className="group-footer">
        {t("geminiKeyHelp")}{" "}
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
        >
          {t("getGeminiKey")}
        </a>
      </p>
      <p className="group-footer">
        {t("accessPinHelp", { count: String(serverDailyLimit) })}
      </p>
    </>
  );
}
