"use client";

import { useEffect, useState } from "react";

export const preparationKey = (uid: string) =>
  `sarhmat-offline-prepared:${uid}`;

export function useOfflineShell() {
  const [status, setStatus] = useState<"waiting" | "ready" | "error">(
    "waiting",
  );
  const [update, setUpdate] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry triggers a new registration attempt.
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      setStatus("error");
      return;
    }
    const workers = navigator.serviceWorker;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null | undefined;
    const showState = () => {
      if (!active) return;
      if (workers.controller && registration?.active) setStatus("ready");
      else if (installing?.state === "redundant") setStatus("error");
      setUpdate(Boolean(workers.controller && registration?.waiting));
    };
    const watch = () => {
      installing?.removeEventListener("statechange", showState);
      installing = registration?.installing;
      installing?.addEventListener("statechange", showState);
      showState();
    };
    workers.addEventListener("controllerchange", showState);
    const update = () => {
      if (navigator.onLine) void registration?.update().catch(() => {});
    };
    void workers
      .getRegistration("/")
      .then(
        (existing) =>
          existing ??
          workers.register("/sw.js", { scope: "/", updateViaCache: "none" }),
      )
      .then((result) => {
        if (!active) return;
        registration = result;
        registration.addEventListener("updatefound", watch);
        watch();
        update();
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    window.addEventListener("online", update);
    return () => {
      active = false;
      window.removeEventListener("online", update);
      registration?.removeEventListener("updatefound", watch);
      installing?.removeEventListener("statechange", showState);
      workers.removeEventListener("controllerchange", showState);
    };
  }, [attempt]);

  return {
    status,
    update,
    retry: () => {
      setStatus("waiting");
      setAttempt((value) => value + 1);
    },
  };
}

export function probePersistentStorage(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    try {
      const request = indexedDB.open("sarhmat-storage-check", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("check");
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction("check", "readwrite");
        transaction.objectStore("check").put(true, "writable");
        transaction.oncomplete = () => {
          database.close();
          resolve(true);
        };
        transaction.onabort = () => {
          database.close();
          resolve(false);
        };
      };
    } catch {
      resolve(false);
    }
  });
}
