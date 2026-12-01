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
  journalCollection,
  readJournal,
  recordKey,
  writeJournal,
} from "./firestore-journal";

export function useJournalStore(database: Firestore, uid: string) {
  const [data, setData] = useState<JournalData>(emptyJournal);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [fromCache, setFromCache] = useState(true);
  const [pendingSnapshot, setPendingSnapshot] = useState(false);
  const [inFlight, setInFlight] = useState(0);
  const [awaitingLocal, setAwaitingLocal] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [failures, setFailures] = useState<
    { id: number; mutations: Mutation[] }[]
  >([]);
  const failed = failures[0];
  const [listenerAttempt, setListenerAttempt] = useState(0);
  const operation = useRef(0);
  const latest = useRef(new Map<string, number>());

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
        setError("");
      },
      () => {
        setError("မှတ်တမ်း ဖွင့်မရသေးပါ။ ချိတ်ဆက်မှု စစ်ပြီး ထပ်ဖွင့်ပါ။");
      },
    );
  }, [database, uid, listenerAttempt]);

  function save(mutations: Mutation[]) {
    const id = ++operation.current;
    const writeId = crypto.randomUUID();
    setAwaitingLocal(
      (current) =>
        new Map([
          ...current,
          ...mutations.map((item) => [recordKey(item), writeId] as const),
        ]),
    );
    for (const item of mutations) latest.current.set(recordKey(item), id);
    setInFlight((count) => count + 1);
    void (async () => {
      try {
        await writeJournal(database, uid, mutations, writeId);
      } catch {
        setFailures((items) => [...items, { id, mutations }]);
      } finally {
        setAwaitingLocal(
          (current) =>
            new Map([...current].filter(([, value]) => value !== writeId)),
        );
        setInFlight((count) => count - 1);
      }
    })();
  }

  function retry() {
    if (!failed) return;
    dismiss();
    if (
      failed.mutations.every(
        (item) => latest.current.get(recordKey(item)) === failed.id,
      )
    )
      save(failed.mutations);
  }

  function dismiss() {
    setFailures((items) => items.slice(1));
  }

  async function finishPending() {
    await waitForPendingWrites(database);
  }

  return {
    data,
    save,
    loaded,
    fromCache,
    pending: pendingSnapshot || inFlight > 0,
    savedLocally: pendingSnapshot && awaitingLocal.size === 0,
    failed: Boolean(failed),
    retry,
    dismiss,
    recoverableEntry:
      failed?.mutations.length === 1 &&
      failed.mutations[0].collection === "entries" &&
      latest.current.get(recordKey(failed.mutations[0])) === failed.id
        ? failed.mutations[0].value
        : undefined,
    error,
    retryRead: () => setListenerAttempt((attempt) => attempt + 1),
    finishPending,
  };
}
