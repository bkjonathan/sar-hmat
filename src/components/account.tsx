"use client";

import {
  type Auth,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  clearIndexedDbPersistence,
  type Firestore,
  terminate,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { firebaseAuth, journalDatabase } from "@/data/firebase";
import { preparationKey, probePersistentStorage } from "@/data/offline";
import { clearWriteRecovery } from "@/data/write-recovery";
import { Journal } from "./journal";
import { Brand } from "./ui";

const trustKey = "sarhmat-trusted-account";

export function Account() {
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
    } catch {
      setClosing(false);
      throw Error("အကောင့်ထွက်မရသေးပါ။ ထပ်စမ်းပါ။");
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
        <h1>စားမှတ်</h1>
        <p>အကောင့်ချိတ်ဆက်ဖို့ Firebase ကို သတ်မှတ်ပေးဖို့ လိုပါတယ်။</p>
      </AccountFrame>
    );
  if (closing || !auth || user === undefined || (user && !database))
    return (
      <AccountFrame>
        <output>စားမှတ် ဖွင့်နေပါတယ်…</output>
      </AccountFrame>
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
  return (
    <main className="account-frame">
      <section className="account-card stack">
        <Brand />
        {children}
      </section>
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
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [trust, setTrust] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!navigator.onLine) {
      setError("အကောင့်ဖွင့်ဖို့ ဒါမှမဟုတ် အကောင့်ဝင်ဖို့ အင်တာနက် ချိတ်ပါ။");
      return;
    }
    setWorking(true);
    onWorking(true);
    setError("");
    try {
      await setPersistence(
        auth,
        trust ? browserLocalPersistence : browserSessionPersistence,
      );
      const credential = await (creating
        ? createUserWithEmailAndPassword
        : signInWithEmailAndPassword)(auth, email.trim(), password);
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
        code === "auth/email-already-in-use"
          ? "ဒီအီးမေးလ်နဲ့ အကောင့် ရှိပြီးသားပါ။"
          : code === "auth/network-request-failed"
            ? "အကောင့်ချိတ်မရပါ။ အင်တာနက် စစ်ပြီး ထပ်စမ်းပါ။"
            : creating
              ? "အီးမေးလ် စစ်ပါ။ စကားဝှက် အနည်းဆုံး ၆ လုံး ထည့်ပါ။"
              : "အကောင့်ဝင်မရပါ။ အီးမေးလ်နဲ့ စကားဝှက် ပြန်စစ်ပါ။",
      );
    } finally {
      onWorking(false);
      setWorking(false);
    }
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h1>{creating ? "အကောင့် ဖွင့်မယ်" : "အကောင့် ဝင်မယ်"}</h1>
      <label className="field">
        အီးမေးလ်
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        စကားဝှက်
        <input
          type="password"
          autoComplete={creating ? "new-password" : "current-password"}
          required
          minLength={creating ? 6 : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={trust}
          onChange={(event) => setTrust(event.target.checked)}
        />
        ကိုယ်ပိုင်စက်ပါ။ အော့ဖ်လိုင်း သုံးဖို့ ဒီစက်မှာ သိမ်းထားမယ်။
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary" disabled={working}>
        {working ? "ချိတ်နေပါတယ်…" : creating ? "အကောင့် ဖွင့်မယ်" : "အကောင့် ဝင်မယ်"}
      </button>
      <button
        type="button"
        className="link-button"
        disabled={working}
        onClick={() => {
          setCreating(!creating);
          setError("");
        }}
      >
        {creating ? "အကောင့် ရှိပြီးသားပါ" : "အကောင့် အသစ်ဖွင့်မယ်"}
      </button>
    </form>
  );
}
