import type { Firestore } from "firebase/firestore";
import type { Mutation } from "@/domain/journal";
import { type WriteBases, wasCommitted } from "./firestore-journal";

export type JournalAttempt = {
  id: string;
  mutations: Mutation[];
  bases?: WriteBases;
};

const prefix = (uid: string) => `sarhmat-pending-write:${uid}:`;
const key = (uid: string, id: string) => prefix(uid) + id;

export function keepRecovery(uid: string, attempt: JournalAttempt): boolean {
  try {
    localStorage.setItem(key(uid, attempt.id), JSON.stringify(attempt));
    return true;
  } catch {
    return false;
  }
}

export function forgetRecovery(uid: string, id: string) {
  localStorage.removeItem(key(uid, id));
}

export function clearWriteRecovery(uid: string) {
  for (const id of recoveryIds(uid)) forgetRecovery(uid, id);
}

export function recoveryIdForKey(uid: string, storageKey: string | null) {
  return storageKey?.startsWith(prefix(uid))
    ? storageKey.slice(prefix(uid).length)
    : undefined;
}

export function hasWriteRecovery(uid: string): boolean | undefined {
  try {
    return recoveryIds(uid).length > 0;
  } catch {
    return undefined;
  }
}

function recoveryIds(uid: string): string[] {
  const ids: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const id = recoveryIdForKey(uid, localStorage.key(index));
    if (id) ids.push(id);
  }
  return ids;
}

export async function checkRecovery(
  database: Firestore,
  uid: string,
): Promise<JournalAttempt[]> {
  if (!navigator.locks) return [];

  const results = await Promise.all(
    recoveryIds(uid).map((id) =>
      navigator.locks.request(
        key(uid, id),
        { ifAvailable: true },
        async (lock) => {
          // An open tab is still tracking the write using Firestore's commit promise.
          if (!lock) return null;
          const stored = localStorage.getItem(key(uid, id));
          if (!stored) return null;
          const parsed = JSON.parse(stored);
          const attempt: JournalAttempt = Array.isArray(parsed)
            ? { id, mutations: parsed }
            : parsed;
          if (await wasCommitted(database, uid, id, attempt.mutations)) {
            forgetRecovery(uid, id);
            return null;
          }
          return attempt;
        },
      ),
    ),
  );
  return results.filter((attempt) => attempt !== null);
}

export function withWriteRecovery<T>(
  uid: string,
  id: string,
  write: () => Promise<T>,
) {
  return navigator.locks.request(key(uid, id), write);
}
