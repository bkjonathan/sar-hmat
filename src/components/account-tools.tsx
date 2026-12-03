"use client";

import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import { useState } from "react";
import { downloadAccount } from "@/data/account-export";
import { callFunction } from "@/data/call-function";
import { firebaseAuth } from "@/data/firebase";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";

export function AccountTools({
  user,
  disabled,
  finishPending,
  onDeleted,
}: {
  user: User;
  disabled: boolean;
  finishPending: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Message>();
  const [error, setError] = useState<Message>();

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await action();
    } catch (cause) {
      const code = (cause as { code?: string })?.code;
      setError(
        [
          "auth/wrong-password",
          "auth/invalid-credential",
          "auth/too-many-requests",
        ].includes(code ?? "")
          ? "reauthFailed"
          : "accountActionFailed",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <div className="actions">
        <button
          className="secondary"
          type="button"
          disabled={disabled || busy}
          onClick={() =>
            void act(async () => {
              const auth = firebaseAuth();
              if (!auth || !user.email) throw new Error();
              await sendPasswordResetEmail(auth, user.email);
              setNotice("resetSent");
            })
          }
        >
          {t("resetPassword")}
        </button>
        {(["json", "csv"] as const).map((format) => (
          <button
            className="secondary"
            key={format}
            type="button"
            disabled={disabled || busy}
            onClick={() =>
              void act(async () => {
                await finishPending();
                await downloadAccount(user, format);
                setNotice("downloadReady");
              })
            }
          >
            {t("exportFormat", { format: format.toUpperCase() })}
          </button>
        ))}
      </div>
      {confirming ? (
        <form
          className="stack callout"
          onSubmit={(event) => {
            event.preventDefault();
            if (!user.email || !password || busy || disabled) return;
            const credential = EmailAuthProvider.credential(
              user.email,
              password,
            );
            setPassword("");
            void act(async () => {
              await finishPending();
              await reauthenticateWithCredential(user, credential);
              await user.getIdToken(true);
              await callFunction("deleteJournalAccount", {}, 30000);
              setNotice("deletionRequested");
              await onDeleted();
            });
          }}
        >
          <p>{t("deleteWarning")}</p>
          <label className="field">
            {t("password")}
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              className="danger"
              type="submit"
              disabled={busy || disabled || !password}
            >
              {t("deletePermanently")}
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                setPassword("");
              }}
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="link-button"
          type="button"
          disabled={busy || disabled}
          onClick={() => setConfirming(true)}
        >
          {t("deleteAccount")}
        </button>
      )}
      {busy && <output>{t("authWorking")}</output>}
      {notice && <output>{t(notice)}</output>}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
    </div>
  );
}
