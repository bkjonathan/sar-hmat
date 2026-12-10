"use client";

import { useEffect, useRef, useState } from "react";

// When this page last reloaded for an update, so a worker that keeps failing
// to take over cannot reload the page over and over.
const reloadKey = "sarhmat-update-reload";
const reloadPause = 60_000;

/** True when a reload would lose nothing: no open sheet and no field in use. */
function idle() {
  if (document.querySelector("dialog[open]")) return false;
  const focused = document.activeElement;
  return !(
    focused instanceof HTMLElement &&
    focused.matches("input, textarea, select, [contenteditable='true']")
  );
}

function reloadedRecently() {
  try {
    return (
      Date.now() - Number(sessionStorage.getItem(reloadKey) ?? 0) < reloadPause
    );
  } catch {
    return false;
  }
}

export function useOfflineShell() {
  const [update, setUpdate] = useState(false);
  // Another window activated a new worker; this page still runs the old code.
  const [replaced, setReplaced] = useState(false);
  const latest = useRef<ServiceWorkerRegistration>(undefined);
  const requested = useRef(false);

  /** Activates the waiting version now and reloads this page into it. */
  function applyUpdate() {
    const waiting = latest.current?.waiting;
    if (!waiting || requested.current) return;
    requested.current = true;
    try {
      sessionStorage.setItem(reloadKey, String(Date.now()));
    } catch {
      // The reload still happens; only the loop guard is lost.
    }
    waiting.postMessage({ type: "skip-waiting" });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: applyUpdate only reads refs.
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    const workers = navigator.serviceWorker;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null | undefined;
    const showState = () => {
      if (!active) return;
      const waiting = Boolean(workers.controller && registration?.waiting);
      setUpdate(waiting);
      // Take a new version straight away unless that could drop a draft;
      // otherwise the app offers "Update now".
      if (waiting && idle() && !reloadedRecently()) applyUpdate();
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
    const check = () => {
      if (navigator.onLine) void registration?.update().catch(() => {});
      showState();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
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
        check();
      })
      .catch(() => {
        // Without a worker the app still runs online.
      });
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", onVisible);
      registration?.removeEventListener("updatefound", watch);
      installing?.removeEventListener("statechange", showState);
      workers.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return { update, replaced, applyUpdate };
}
