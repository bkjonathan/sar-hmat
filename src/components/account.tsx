"use client";

import {
  type Auth,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
  type UserCredential,
} from "firebase/auth";
import {
  clearIndexedDbPersistence,
  type Firestore,
  terminate,
  waitForPendingWrites,
} from "firebase/firestore";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  appDatabase,
  firebaseAuth,
  googleProvider,
  UnsyncedChanges,
} from "@/data/firebase";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { App } from "./app";
import { LanguageSwitch } from "./language-switch";
import { LegalLinks } from "./legal-page";
import { InstallButton, usePwa } from "./pwa";
import { Brand, Icon } from "./ui";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="google-mark">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

// Set before a reload when the session ended without the person signing out.
const sessionEndedKey = "sarhmat-session-ended";
// Kept on this device after sign-out: not account data.
const deviceKeys = new Set([
  "sarhmat-language",
  "sarhmat-install-suggestion-shown",
]);

/** Firestore's offline copy is still on this device. */
async function hasOfflineCopy() {
  try {
    return (await indexedDB.databases()).some((db) =>
      db.name?.startsWith("firestore/"),
    );
  } catch {
    return false;
  }
}

/** Removes the signed-out account's offline copy and app settings. */
async function clearDevice(database: Firestore) {
  try {
    await terminate(database);
    await clearIndexedDbPersistence(database);
  } catch {
    // A second tab may still have the cache open. Its auth listener also signs out.
  }
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith("sarhmat-") && !deviceKeys.has(key))
        localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable; the Firestore copy is already gone.
  }
}

export function Account() {
  const { t } = useLanguage();
  const [auth, setAuth] = useState<Auth>();
  const [user, setUser] = useState<User | null>();
  const [available, setAvailable] = useState<boolean>();
  const [database, setDatabase] = useState<Firestore>();
  const [closing, setClosing] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const interactive = useRef(false);
  // True while this page signs out on purpose.
  const leaving = useRef(false);

  useEffect(() => {
    // Set when this load follows a clean-up reload, which then never repeats.
    let cleaned = false;
    try {
      cleaned = sessionStorage.getItem(sessionEndedKey) === "yes";
      sessionStorage.removeItem(sessionEndedKey);
    } catch {
      // Without storage the message is skipped.
    }
    setSessionEnded(cleaned);
    const service = firebaseAuth();
    setAvailable(Boolean(service));
    if (!service) return;
    setAuth(service);
    let previous: User | null | undefined;
    return onAuthStateChanged(service, (account) => {
      const was = previous;
      previous = account;
      if (interactive.current) return;
      if (account || leaving.current) {
        setUser(account);
        return;
      }
      // Signed out without choosing to, here or in another tab, or the cache
      // of an earlier session was left behind: clear this device first.
      void (async () => {
        if (!was && (cleaned || !(await hasOfflineCopy()))) {
          setUser(null);
          return;
        }
        setClosing(true);
        await clearDevice(appDatabase(service.app));
        try {
          sessionStorage.setItem(sessionEndedKey, "yes");
        } catch {
          // The reload still signs in fresh.
        }
        window.location.reload();
      })();
    });
  }, []);

  useEffect(() => {
    if (user && auth && !closing) setDatabase(appDatabase(auth.app));
  }, [auth, user, closing]);

  /**
   * Sends queued writes, then signs out and clears this device's copy. Throws
   * UnsyncedChanges if writes are still waiting after a few seconds, unless
   * `force` says the person accepted losing them.
   */
  async function endSession(force = false) {
    if (!auth) return;
    if (database && !force) {
      const synced = await Promise.race([
        waitForPendingWrites(database).then(() => true),
        new Promise<boolean>((done) => setTimeout(() => done(false), 8000)),
      ]);
      if (!synced) throw new UnsyncedChanges();
    }
    leaving.current = true;
    setClosing(true);
    try {
      await signOut(auth);
    } catch (error) {
      leaving.current = false;
      setClosing(false);
      throw error;
    }
    if (database) await clearDevice(database);
    window.location.reload();
  }

  if (available === false)
    return (
      <AccountFrame>
        <h1>{t("brand")}</h1>
        <p>{t("firebaseRequired")}</p>
      </AccountFrame>
    );
  if (closing || !auth || user === undefined || (user && !database))
    return (
      <main className="account-frame">
        <div className="launch-splash">
          <Image
            src="/app-icon-192.png"
            alt=""
            width={128}
            height={128}
            unoptimized
          />
          <strong>{t("brand")}</strong>
          <output>{t("appLoading")}</output>
        </div>
      </main>
    );
  if (user && database)
    return (
      <App
        key={user.uid}
        database={database}
        user={user}
        onSignOut={endSession}
      />
    );
  return (
    <AccountFrame>
      {sessionEnded && (
        <p className="callout" role="alert">
          {t("sessionEnded")}
        </p>
      )}
      <SignIn
        auth={auth}
        onWorking={(value) => {
          interactive.current = value;
        }}
        onSignedIn={setUser}
      />
    </AccountFrame>
  );
}

function AccountFrame({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const { shell } = usePwa();
  return (
    <main className="account-frame">
      {(shell.update || shell.replaced) && (
        <div className="callout update-callout account-update">
          <p>{t("updateReady")}</p>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              shell.replaced ? window.location.reload() : shell.applyUpdate()
            }
          >
            {t("updateNow")}
          </button>
        </div>
      )}
      <div className="account-card">
        <header className="account-header">
          <Brand />
          <LanguageSwitch />
        </header>
        <aside className="account-hero">
          <div className="account-hero-copy">
            <p className="account-hero-title">{t("accountHeroTitle")}</p>
            <p className="account-hero-detail">{t("accountHeroDetail")}</p>
          </div>
        </aside>
        <div className="account-content">{children}</div>
      </div>
    </main>
  );
}

function SignIn({
  auth,
  onSignedIn,
  onWorking,
}: {
  auth: Auth;
  onWorking: (value: boolean) => void;
  onSignedIn: (account: User) => void;
}) {
  const { t } = useLanguage();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<Message>();
  const [reset, setReset] = useState(false);

  async function authenticate(
    signIn: () => Promise<UserCredential>,
    failure: (code: unknown) => Message | undefined,
  ) {
    if (!navigator.onLine) {
      setError("authOffline");
      return;
    }
    setWorking(true);
    setReset(false);
    onWorking(true);
    setError(undefined);
    try {
      const credential = await signIn();
      onSignedIn(credential.user);
    } catch (cause) {
      const code =
        typeof cause === "object" && cause !== null && "code" in cause
          ? cause.code
          : "";
      setError(
        code === "auth/network-request-failed"
          ? "authNetworkError"
          : failure(code),
      );
    } finally {
      onWorking(false);
      setWorking(false);
    }
  }

  function submit() {
    const address = email.trim();
    const invalid: Message | undefined = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      address,
    )
      ? "emailInvalid"
      : !password
        ? "passwordRequired"
        : creating && password.length < 6
          ? "passwordTooShort"
          : undefined;
    if (invalid) {
      setError(invalid);
      return;
    }
    return authenticate(
      () =>
        (creating
          ? createUserWithEmailAndPassword
          : signInWithEmailAndPassword)(auth, email.trim(), password),
      (code) =>
        code === "auth/email-already-in-use"
          ? "emailInUse"
          : creating
            ? "createAccountError"
            : "signInError",
    );
  }

  function continueWithGoogle() {
    return authenticate(
      () => signInWithPopup(auth, googleProvider()),
      (code) =>
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/user-cancelled"
          ? undefined
          : code === "auth/popup-blocked"
            ? "googlePopupBlocked"
            : code === "auth/account-exists-with-different-credential"
              ? "googleAccountExists"
              : "googleSignInError",
    );
  }

  return (
    <form
      className="account-form"
      // The app shows its own bilingual errors instead of the browser's.
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h1>{creating ? t("createAccount") : t("signIn")}</h1>
      <label className="field">
        {t("email")}
        <span className="input-icon">
          <Icon name="mail" />
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </span>
      </label>
      <div className="field">
        <label htmlFor="account-password">{t("password")}</label>
        <span className="input-icon password-input">
          <Icon name="lock" />
          <input
            id="account-password"
            type={showPassword ? "text" : "password"}
            autoComplete={creating ? "new-password" : "current-password"}
            required
            minLength={creating ? 6 : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            className="reveal-password"
            type="button"
            aria-label={t("showCharacters")}
            aria-pressed={showPassword}
            onClick={() => setShowPassword(!showPassword)}
          >
            <Icon name={showPassword ? "eyeOff" : "eye"} />
          </button>
        </span>
      </div>
      {!creating && (
        <button
          className="link-button"
          type="button"
          disabled={!email.trim() || working}
          onClick={async () => {
            setError(undefined);
            setReset(false);
            setWorking(true);
            try {
              await sendPasswordResetEmail(auth, email.trim());
              setReset(true);
            } catch (cause) {
              if ((cause as { code?: string })?.code === "auth/user-not-found")
                setReset(true);
              else setError("resetFailed");
            } finally {
              setWorking(false);
            }
          }}
        >
          {t("resetPassword")}
        </button>
      )}
      {reset && <output>{t("resetSent")}</output>}
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      <button
        type="submit"
        className="primary"
        disabled={working}
        aria-busy={working}
      >
        {working
          ? t("authWorking")
          : creating
            ? t("createAccount")
            : t("signIn")}
        {working ? (
          <span className="spinner" aria-hidden="true" />
        ) : (
          <Icon name="arrow" />
        )}
      </button>
      <p className="auth-divider">
        <span>{t("or")}</span>
      </p>
      <button
        type="button"
        className="google-button"
        disabled={working}
        onClick={() => void continueWithGoogle()}
      >
        <GoogleMark />
        {t("continueWithGoogle")}
      </button>
      <button
        type="button"
        className="link-button"
        disabled={working}
        onClick={() => {
          setCreating(!creating);
          setReset(false);
          setError(undefined);
        }}
      >
        {creating ? t("haveAccount") : t("createNewAccount")}
      </button>
      <p className="legal-links">
        {creating && <>{t("createAccountAgreement")} </>}
        <LegalLinks />
      </p>
      <p className="legal-links">
        <a href="/guide">{t("userGuide")}</a>
      </p>
      <InstallButton compact suggest={!creating} />
    </form>
  );
}
