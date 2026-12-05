"use client";

import {
  type Auth,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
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
} from "firebase/firestore";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { firebaseAuth, googleProvider, journalDatabase } from "@/data/firebase";
import { preparationKey, probePersistentStorage } from "@/data/offline";
import { clearWriteRecovery } from "@/data/write-recovery";
import { useLanguage } from "@/i18n/language";
import type { Message } from "@/i18n/messages";
import { Journal } from "./journal";
import { LanguageSwitch } from "./language-switch";
import { LegalLinks } from "./legal-page";
import { InstallButton } from "./pwa";
import { Brand, Icon } from "./ui";

const trustKey = "sarhmat-trusted-account";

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

export function Account() {
  const { t } = useLanguage();
  const [auth, setAuth] = useState<Auth>();
  const [user, setUser] = useState<User | null>();
  const [trusted, setTrusted] = useState(false);
  const [persistence, setPersistenceState] = useState(false);
  const [available, setAvailable] = useState<boolean>();
  const [database, setDatabase] = useState<Firestore>();
  const [closing, setClosing] = useState(false);
  const interactive = useRef(false);

  useEffect(() => {
    const service = firebaseAuth();
    setAvailable(Boolean(service));
    if (!service) return;
    setAuth(service);
    return onAuthStateChanged(service, (account) => {
      if (interactive.current) return;
      let persistent = false;
      try {
        persistent = Boolean(
          account && localStorage.getItem(trustKey) === account.uid,
        );
      } catch {
        /* Storage is unavailable. */
      }
      setTrusted(persistent);
      setUser(account);
    });
  }, []);

  useEffect(() => {
    if (!user || !auth || closing) return;
    let active = true;
    void (trusted ? probePersistentStorage() : Promise.resolve(false)).then(
      (persistent) => {
        if (!active) return;
        setPersistenceState(persistent);
        setDatabase(journalDatabase(auth.app, persistent));
      },
    );
    return () => {
      active = false;
    };
  }, [auth, user, trusted, closing]);

  async function endSession() {
    if (!auth) return;
    setClosing(true);
    try {
      await signOut(auth);
    } catch (error) {
      setClosing(false);
      throw error;
    }
    try {
      localStorage.removeItem(trustKey);
      if (user) {
        localStorage.removeItem(preparationKey(user.uid));
        clearWriteRecovery(user.uid);
      }
      if (database) {
        await terminate(database);
        if (trusted) await clearIndexedDbPersistence(database);
      }
    } catch {
      // A second tab may still have the cache open. Its auth listener also signs out.
    } finally {
      window.location.reload();
    }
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
      <Journal
        key={user.uid}
        database={database}
        user={user}
        trusted={trusted}
        persistent={persistence}
        onSignOut={endSession}
      />
    );
  return (
    <AccountFrame>
      <SignIn
        auth={auth}
        onWorking={(value) => {
          interactive.current = value;
        }}
        onSignedIn={(account, trust) => {
          setTrusted(trust);
          setUser(account);
        }}
      />
    </AccountFrame>
  );
}

function AccountFrame({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <main className="account-frame">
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
  onSignedIn: (account: User, trusted: boolean) => void;
}) {
  const { t } = useLanguage();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [trust, setTrust] = useState(false);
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
      await setPersistence(
        auth,
        trust ? browserLocalPersistence : browserSessionPersistence,
      );
      const credential = await signIn();
      let enabled = trust;
      try {
        if (trust) localStorage.setItem(trustKey, credential.user.uid);
        else localStorage.removeItem(trustKey);
      } catch {
        enabled = false;
      }
      onSignedIn(credential.user, enabled);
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
      <label className="checkbox">
        <span>{t("trustDevice")}</span>
        <input
          type="checkbox"
          checked={trust}
          onChange={(event) => setTrust(event.target.checked)}
        />
      </label>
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
