"use client";

import {
  type Firestore,
  onSnapshot,
  waitForPendingWrites,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
  emptyJournal,
  type JournalData,
  type Mutation,
} from "@/domain/journal";
import {
  consumeReceipt,
  journalCollection,
  readJournal,
  recordKey,
  writeJournal,
} from "./firestore-journal";
import {
  checkRecovery,
  forgetRecovery,
  hasWriteRecovery,
  type JournalAttempt,
  keepRecovery,
  recoveryIdForKey,
  withWriteRecovery,
} from "./write-recovery";

type FailedWrite = JournalAttempt & { durable: boolean; denied?: boolean };

function permissionDenied(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "permission-denied"
  );
}

export function useJournalStore(
  database: Firestore,
  uid: string,
  persistent: boolean,
) {
  const [data, setData] = useState<JournalData>(emptyJournal);
  const [error, setError] = useState<"denied" | "read" | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [fromCache, setFromCache] = useState(true);
  const [pendingSnapshot, setPendingSnapshot] = useState(false);
  const [inFlight, setInFlight] = useState(0);
  const [awaitingLocal, setAwaitingLocal] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [failures, setFailures] = useState<FailedWrite[]>([]);
  const [checkingRecovery, setCheckingRecovery] = useState(persistent);
  const [recoveryWarning, setRecoveryWarning] = useState(false);
  const [listenerAttempt, setListenerAttempt] = useState(0);
  const latest = useRef(new Map<string, string>());
  const failed = failures[0];

  // biome-ignore lint/correctness/useExhaustiveDependencies: the retry button restarts a stopped listener.
  useEffect(() => {
    return onSnapshot(
      journalCollection(database, uid),
      { includeMetadataChanges: true },
      (snapshot) => {
        setData(readJournal(snapshot.docs));
        setFromCache(snapshot.metadata.fromCache);
        setPendingSnapshot(snapshot.metadata.hasPendingWrites);
        const visible = new Map(
          snapshot.docs.map((document) => [
            document.id,
            document.get("writeId"),
          ]),
        );
        setAwaitingLocal(
          (current) =>
            new Map(
              [...current].filter(
                ([key, writeId]) => visible.get(key) !== writeId,
              ),
            ),
        );
        setLoaded(true);
        setError(null);
      },
      (cause) => {
        setError(permissionDenied(cause) ? "denied" : "read");
      },
    );
  }, [database, uid, listenerAttempt]);

  useEffect(() => {
    if (!persistent) return;
    const pendingRecovery = hasWriteRecovery(uid);
    setCheckingRecovery(Boolean(pendingRecovery));
    if (pendingRecovery === undefined) setRecoveryWarning(true);
  }, [persistent, uid]);

  useEffect(() => {
    if (!persistent || !loaded || fromCache || pendingSnapshot) return;
    let active = true;
    void (async () => {
      try {
        // A newly opened tab can receive its first server snapshot while the SDK is still draining its offline queue.
        await waitForPendingWrites(database);
        if (!active) return;
        const restored = await checkRecovery(database, uid);
        if (!active) return;
        setFailures((current) => [
          ...current,
          ...restored
            .filter(
              (attempt) => !current.some((item) => item.id === attempt.id),
            )
            .map((attempt) => ({ ...attempt, durable: true })),
        ]);
        setRecoveryWarning(false);
      } catch {
        if (active) setRecoveryWarning(true);
      } finally {
        if (active) setCheckingRecovery(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [database, uid, loaded, fromCache, pendingSnapshot, persistent]);

  useEffect(() => {
    if (!persistent) return;
    const onStorage = (event: StorageEvent) => {
      const id = recoveryIdForKey(uid, event.key);
      if (id && event.newValue === null) {
        setFailures((items) =>
          items.filter((item) => item.id !== id || !item.durable),
        );
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [persistent, uid]);

  function dismiss(id = failed?.id) {
    if (!id) return;
    if (failures.some((item) => item.id === id && item.durable)) {
      try {
        forgetRecovery(uid, id);
      } catch {
        setRecoveryWarning(true);
        return;
      }
    }
    setFailures((items) => items.filter((item) => item.id !== id));
  }

  function save(mutations: Mutation[], replaces?: string) {
    const id = crypto.randomUUID();
    const attempt = { id, mutations };
    setAwaitingLocal(
      (current) =>
        new Map([
          ...current,
          ...mutations.map((item) => [recordKey(item), id] as const),
        ]),
    );
    for (const item of mutations) latest.current.set(recordKey(item), id);
    setInFlight((count) => count + 1);

    void (async () => {
      let durable = false;
      async function commit() {
        durable =
          persistent && Boolean(navigator.locks) && keepRecovery(uid, attempt);
        if (persistent && !durable) setRecoveryWarning(true);
        if (durable && replaces) dismiss(replaces);
        await writeJournal(database, uid, mutations, id, durable);
        if (replaces && !durable) dismiss(replaces);
        if (durable) {
          try {
            forgetRecovery(uid, id);
            void consumeReceipt(database, uid, id).catch(() => {});
          } catch {
            setRecoveryWarning(true);
          }
        }
      }
      try {
        if (persistent && navigator.locks)
          await withWriteRecovery(uid, id, commit);
        else await commit();
      } catch (cause) {
        setFailures((items) =>
          items.some((item) => item.id === id)
            ? items
            : [
                ...items,
                { ...attempt, durable, denied: permissionDenied(cause) },
              ],
        );
      } finally {
        setAwaitingLocal(
          (current) =>
            new Map([...current].filter(([, value]) => value !== id)),
        );
        setInFlight((count) => count - 1);
      }
    })();
  }

  const canRetry = failed?.mutations.every((item) => {
    const last = latest.current.get(recordKey(item));
    return last === undefined || last === failed.id;
  });
  const firstMutation =
    canRetry && failed.mutations.length === 1 ? failed.mutations[0] : undefined;

  return {
    data,
    save,
    loaded,
    fromCache,
    pending: pendingSnapshot || inFlight > 0,
    savedLocally: pendingSnapshot && awaitingLocal.size === 0,
    checkingRecovery,
    recoveryWarning,
    failed: Boolean(failed),
    writeDenied: failed?.denied ?? false,
    canRetry: Boolean(canRetry),
    retry: () => {
      if (canRetry) save(failed.mutations, failed.id);
    },
    dismiss: () => dismiss(),
    recoverableEntry:
      firstMutation?.collection === "entries" && firstMutation.value
        ? { entry: firstMutation.value, id: failed.id }
        : undefined,
    error,
    retryRead: () => setListenerAttempt((attempt) => attempt + 1),
    finishPending: async () => {
      await waitForPendingWrites(database);
      if (persistent && hasWriteRecovery(uid))
        throw Error("A locally saved change still needs review");
    },
  };
}
