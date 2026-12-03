"use client";

import {
  type Firestore,
  onSnapshot,
  type Query,
  type QuerySnapshot,
  waitForPendingWrites,
} from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Mutation } from "@/domain/journal";
import {
  catalogueQuery,
  entriesQuery,
  readJournal,
  receipt,
  recordKey,
  type WriteBases,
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

function useJournalQuery(source: Query | null, attempt: number) {
  const [result, setResult] = useState<{
    source: Query;
    snapshot?: QuerySnapshot;
    error?: "denied" | "read";
  }>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit retry reopens the stream.
  useEffect(() => {
    if (!source) return;
    return onSnapshot(
      source,
      { includeMetadataChanges: true },
      (snapshot) => setResult({ source, snapshot }),
      (error) =>
        setResult({
          source,
          error: permissionDenied(error) ? "denied" : "read",
        }),
    );
  }, [source, attempt]);
  return result?.source === source ? result : undefined;
}

export function useJournalStore(
  database: Firestore,
  uid: string,
  persistent: boolean,
  endDate: string,
) {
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

  const catalogueSource = useMemo(
    () => catalogueQuery(database, uid),
    [database, uid],
  );
  const entrySource = useMemo(
    () => (endDate ? entriesQuery(database, uid, endDate) : null),
    [database, uid, endDate],
  );
  const catalogue = useJournalQuery(catalogueSource, listenerAttempt);
  const entries = useJournalQuery(entrySource, listenerAttempt);
  const loaded = Boolean(catalogue?.snapshot && entries?.snapshot);
  const fromCache =
    !loaded ||
    Boolean(
      catalogue?.snapshot?.metadata.fromCache ||
        entries?.snapshot?.metadata.fromCache,
    );
  const pendingSnapshot = Boolean(
    catalogue?.snapshot?.metadata.hasPendingWrites ||
      entries?.snapshot?.metadata.hasPendingWrites,
  );
  const error = catalogue?.error ?? entries?.error;
  const documents = useMemo(
    () => [
      ...(catalogue?.snapshot?.docs ?? []),
      ...(entries?.snapshot?.docs ?? []),
    ],
    [catalogue?.snapshot, entries?.snapshot],
  );
  const data = useMemo(() => readJournal(documents), [documents]);
  const visible = useMemo(() => {
    const map: WriteBases = {};
    for (const document of documents) {
      const { kind, id, revision, writeId, date } = document.data();
      if (kind && id)
        map[recordKey({ collection: kind, id })] = {
          revision: revision ?? 0,
          writeId: writeId ?? null,
          ...(date && { date }),
        };
    }
    return map;
  }, [documents]);

  useEffect(() => {
    setAwaitingLocal(
      (current) =>
        new Map(
          [...current].filter(([key, id]) => visible[key]?.writeId !== id),
        ),
    );
  }, [visible]);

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

  // A restored batch may already have been superseded when its asynchronous
  // receipt is still in transit. Retire it as soon as server proof arrives.
  const recoveredId = failed?.durable ? failed.id : undefined;
  useEffect(() => {
    if (!recoveredId) return;
    return onSnapshot(
      receipt(database, uid, recoveredId),
      (snapshot) => {
        if (!snapshot.exists()) return;
        try {
          forgetRecovery(uid, recoveredId);
          setFailures((items) =>
            items.filter((item) => item.id !== recoveredId),
          );
        } catch {
          setRecoveryWarning(true);
        }
      },
      () => setRecoveryWarning(true),
    );
  }, [database, uid, recoveredId]);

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

  function save(
    mutations: Mutation[],
    replaces?: string,
    originalBases?: WriteBases,
  ) {
    const id = crypto.randomUUID();
    const bases =
      originalBases ??
      Object.fromEntries(
        mutations.map((item) => {
          const key = recordKey(item);
          return [key, visible[key] ?? { revision: 0, writeId: null }];
        }),
      );
    const attempt = { id, mutations, bases };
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
        await writeJournal(database, uid, mutations, id, durable, bases);
        if (replaces && !durable) dismiss(replaces);
        if (durable) {
          try {
            forgetRecovery(uid, id);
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
    const key = recordKey(item);
    const base = failed.bases?.[key];
    // Old recovery records have no base. Ask for a fresh edit if the record already exists.
    return (
      (last === undefined || last === failed.id) &&
      (visible[key]?.revision ?? 0) === (base?.revision ?? 0) &&
      (visible[key]?.writeId ?? null) === (base?.writeId ?? null)
    );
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
      if (canRetry) save(failed.mutations, failed.id, failed.bases);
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
