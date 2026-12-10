"use client";

import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import { type ReactNode, useState } from "react";
import { downloadAccount } from "@/data/account-export";
import { callFunction } from "@/data/call-function";
import { firebaseAuth, googleProvider } from "@/data/firebase";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { Icon } from "./ui";

export function AccountTools({
  user,
  timeZone,
  disabled,
  finishPending,
  onDeleted,
  signOut,
}: {
  user: User;
  /** The profile's time zone, which dates the export file. */
  timeZone: string;
  disabled: boolean;
  finishPending: () => Promise<void>;
  onDeleted: () => Promise<void>;
  signOut?: ReactNode;
}) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Message>();
  const [error, setError] = useState<Message>();
  const hasPassword = user.providerData.some(
    (profile) => profile.providerId === "password",
  );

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
          "auth/user-mismatch",
        ].includes(code ?? "")
          ? "reauthFailed"
          : code === "auth/popup-blocked"
            ? "googlePopupBlocked"
            : "accountActionFailed",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="list">
        {hasPassword && (
          <button
            className="row row-button"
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
            <span className="row-icon" data-tone="gray">
              <Icon name="key" />
            </span>
            <span className="row-label">{t("resetPassword")}</span>
          </button>
        )}
        {(["json", "csv"] as const).map((format) => (
          <button
            className="row row-button"
            key={format}
            type="button"
            disabled={disabled || busy}
            onClick={() =>
              void act(async () => {
                await finishPending();
                await downloadAccount(user, format, timeZone);
                setNotice("downloadReady");
              })
            }
          >
            <span className="row-icon" data-tone="blue">
              <Icon name="download" />
            </span>
            <span className="row-label">
              {t("exportFormat", { format: format.toUpperCase() })}
            </span>
          </button>
        ))}
      </div>
      {busy && <output className="group-footer">{t("authWorking")}</output>}
      {notice && <output className="group-footer">{t(notice)}</output>}
      {error && (
        <p role="alert" className="group-footer error">
          {t(error)}
        </p>
      )}
      <div className="list">
        {signOut}
        {confirming ? (
          <form
            className="row stack delete-confirm"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (busy || disabled) return;
              void act(async () => {
                if (hasPassword) {
                  if (!user.email || !password) throw new Error();
                  const credential = EmailAuthProvider.credential(
                    user.email,
                    password,
                  );
                  setPassword("");
                  await finishPending();
                  await reauthenticateWithCredential(user, credential);
                } else {
                  // Open the popup first, while the click still counts as a user gesture.
                  try {
                    await reauthenticateWithPopup(user, googleProvider());
                  } catch (cause) {
                    const code = (cause as { code?: string })?.code;
                    if (
                      code === "auth/popup-closed-by-user" ||
                      code === "auth/cancelled-popup-request"
                    )
                      return;
                    throw cause;
                  }
                  await finishPending();
                }
                await user.getIdToken(true);
                await callFunction("deleteAccount", {}, 30000);
                setNotice("deletionRequested");
                await onDeleted();
              });
            }}
          >
            <p>{t(hasPassword ? "deleteWarning" : "deleteWarningGoogle")}</p>
            {hasPassword && (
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
            )}
            <div className="actions">
              <button
                className="danger"
                type="submit"
                disabled={busy || disabled || (hasPassword && !password)}
              >
                {t(hasPassword ? "deletePermanently" : "reauthGoogle")}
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
            className="row row-button destructive"
            type="button"
            disabled={busy || disabled}
            onClick={() => setConfirming(true)}
          >
            <span className="row-icon" data-tone="red">
              <Icon name="trash" />
            </span>
            <span className="row-label">{t("deleteAccount")}</span>
          </button>
        )}
      </div>
    </>
  );
}
