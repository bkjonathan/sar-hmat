"use client";

import { useEffect, useRef, useState } from "react";

export const preparationKey = (uid: string) =>
  `sarhmat-offline-prepared:${uid}`;

export function useOfflineShell() {
  const [status, setStatus] = useState<"waiting" | "ready" | "error">(
    "waiting",
  );
  const [update, setUpdate] = useState(false);
  // Another window activated a new worker; this page still runs the old code.
  const [replaced, setReplaced] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef<ServiceWorkerRegistration>(undefined);
  const requested = useRef(false);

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
    let controller = workers.controller;
    const onControllerChange = () => {
      // The first install claims an uncontrolled page; only a swap is an update.
      if (controller && requested.current) window.location.reload();
      else if (controller) setReplaced(true);
      controller = workers.controller;
      showState();
    };
    workers.addEventListener("controllerchange", onControllerChange);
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
        latest.current = result;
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
      workers.removeEventListener("controllerchange", onControllerChange);
    };
  }, [attempt]);

  return {
    status,
    update,
    replaced,
    /** Activates the waiting version now and reloads this page into it. */
    applyUpdate: () => {
      const waiting = latest.current?.waiting;
      if (!waiting) return;
      requested.current = true;
      waiting.postMessage({ type: "skip-waiting" });
    },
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
