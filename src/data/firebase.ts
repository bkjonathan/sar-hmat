"use client";

import {
  type FirebaseApp,
  type FirebaseOptions,
  getApp,
  getApps,
  initializeApp,
} from "firebase/app";
import {
  connectAuthEmulator,
  GoogleAuthProvider,
  getAuth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  type Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

const emulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "true";
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;

const options: FirebaseOptions | null = emulator
  ? {
      projectId: "demo-sarhmat",
      apiKey: "demo-sarhmat",
      appId: "demo-sarhmat",
      // Popup sign-in needs an auth domain; the emulator serves its own handler.
      authDomain: "demo-sarhmat.firebaseapp.com",
    }
  : projectId && apiKey && appId
    ? {
        projectId,
        apiKey,
        appId,
        authDomain: authDomain || `${projectId}.firebaseapp.com`,
      }
    : null;

let app: FirebaseApp | undefined;
let database: Firestore | undefined;

export function firebaseAuth() {
  if (!options) return null;
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(options);
    const auth = getAuth(app);
    if (emulator)
      connectAuthEmulator(auth, `http://${window.location.hostname}:9099`, {
        disableWarnings: true,
      });
  }
  return getAuth(app);
}

export function googleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

/** Firestore with an offline copy on this device, shared across tabs. */
export function appDatabase(app: FirebaseApp): Firestore {
  if (!database) {
    database = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
    if (emulator)
      connectFirestoreEmulator(database, window.location.hostname, 8080);
  }
  return database;
}

/** Unsent changes did not reach the server in time; signing out would lose them. */
export class UnsyncedChanges extends Error {}
