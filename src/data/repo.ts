// Typed access to the user's Firestore documents. Firestore's offline cache
// queues writes; the last write wins.
import {
  collection,
  type DocumentSnapshot,
  doc,
  type Firestore,
  type FirestoreError,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
  where,
  writeBatch,
} from "firebase/firestore";
import type { Food, Log, Profile, SavedMeal, Week } from "../domain/model.ts";
import { starterFoods, starterMeals } from "../domain/starter-pack.ts";

type Lists = { foods: Food; savedMeals: SavedMeal; logs: Log };
export type ListName = keyof Lists;
type OnError = (error: FirestoreError) => void;

const list = (db: Firestore, uid: string, name: ListName) =>
  collection(db, "users", uid, name);
const profileRef = (db: Firestore, uid: string) => doc(db, "users", uid);
const weekRef = (db: Firestore, uid: string, weekStart: string) =>
  doc(db, "users", uid, "weeks", weekStart);

/** Firestore rejects undefined, so leave those keys out. */
function plain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plain);
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) =>
        item === undefined ? [] : [[key, plain(item)]],
      ),
    );
  return value;
}

function stored(item: { id?: string; createdAt?: number; updatedAt?: number }) {
  const { id: _id, createdAt, updatedAt: _updatedAt, ...data } = item;
  return {
    ...(plain(data) as object),
    createdAt:
      createdAt === undefined
        ? serverTimestamp()
        : Timestamp.fromMillis(createdAt),
    updatedAt: serverTimestamp(),
  };
}

function millis(value: unknown): number | undefined {
  return value instanceof Object && "toMillis" in value
    ? (value as Timestamp).toMillis()
    : undefined;
}

function read<T>(snapshot: DocumentSnapshot): T {
  const data = snapshot.data({ serverTimestamps: "estimate" }) ?? {};
  return {
    ...data,
    id: snapshot.id,
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  } as T;
}

export function newId(db: Firestore, uid: string, name: ListName): string {
  return doc(list(db, uid, name)).id;
}

/** Every food or every saved meal, archived ones included. */
export function watchList<K extends "foods" | "savedMeals">(
  db: Firestore,
  uid: string,
  name: K,
  onData: (items: Lists[K][]) => void,
  onError: OnError,
): Unsubscribe {
  return onSnapshot(
    list(db, uid, name),
    (snapshot) => onData(snapshot.docs.map((item) => read<Lists[K]>(item))),
    onError,
  );
}

/** Logs dated from `from` to `to`, both included. */
export function watchLogs(
  db: Firestore,
  uid: string,
  from: string,
  to: string,
  onData: (logs: Log[]) => void,
  onError: OnError,
): Unsubscribe {
  const range = query(
    list(db, uid, "logs"),
    where("date", ">=", from),
    where("date", "<=", to),
  );
  return onSnapshot(
    range,
    (snapshot) => onData(snapshot.docs.map((item) => read<Log>(item))),
    onError,
  );
}

/** Creates or replaces the documents in one atomic write. */
export function save<K extends ListName>(
  db: Firestore,
  uid: string,
  name: K,
  items: readonly Lists[K][],
): Promise<void> {
  const batch = writeBatch(db);
  for (const item of items)
    batch.set(doc(list(db, uid, name), item.id), stored(item));
  return batch.commit();
}

export function remove(
  db: Firestore,
  uid: string,
  name: ListName,
  ids: readonly string[],
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of ids) batch.delete(doc(list(db, uid, name), id));
  return batch.commit();
}

export function defaultProfile(): Profile {
  return {
    language: "my",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    goals: { protein: null, kcal: null },
    hideBreakfast: false,
  };
}

/**
 * The saved profile, or the defaults before anything is saved. `isNew` is
 * true only when the server confirms there is no profile yet: a new account.
 */
export function watchProfile(
  db: Firestore,
  uid: string,
  onData: (profile: Profile, isNew: boolean) => void,
  onError: OnError,
): Unsubscribe {
  return onSnapshot(
    profileRef(db, uid),
    (snapshot) => {
      const { id: _id, ...profile } = read<Profile & { id: string }>(snapshot);
      onData(
        snapshot.exists()
          ? { ...defaultProfile(), ...profile }
          : defaultProfile(),
        !snapshot.exists() && !snapshot.metadata.fromCache,
      );
    },
    onError,
  );
}

export function saveProfile(
  db: Firestore,
  uid: string,
  profile: Profile,
): Promise<void> {
  return setDoc(profileRef(db, uid), stored(profile));
}

/**
 * Changes only these profile fields. Two quick changes, such as goals and then
 * the language, never undo each other the way two whole-profile saves could.
 */
export function patchProfile(
  db: Firestore,
  uid: string,
  changes: Partial<Omit<Profile, "createdAt" | "updatedAt">>,
): Promise<void> {
  return setDoc(
    profileRef(db, uid),
    { ...(plain(changes) as object), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** The week starting on this Monday. An unsaved week has no days. */
export function watchWeek(
  db: Firestore,
  uid: string,
  weekStart: string,
  onData: (week: Week) => void,
  onError: OnError,
): Unsubscribe {
  return onSnapshot(
    weekRef(db, uid, weekStart),
    (snapshot) => {
      const data = snapshot.data({ serverTimestamps: "estimate" });
      onData({
        id: weekStart,
        days: data?.days ?? {},
        revision: data?.revision ?? 0,
        updatedAt: millis(data?.updatedAt),
      });
    },
    onError,
  );
}

export function saveWeek(
  db: Firestore,
  uid: string,
  week: Week,
): Promise<void> {
  return setDoc(weekRef(db, uid, week.id), {
    days: plain(week.days),
    revision: week.revision + 1,
    updatedAt: serverTimestamp(),
  });
}

export const starterPackSize = {
  foods: starterFoods.length,
  savedMeals: starterMeals.length,
};

/**
 * Copies the starter pack into the account in one batch. Documents that
 * already exist, edited or not, are left alone, so running it again adds
 * only what is missing.
 */
export async function addStarterPack(
  db: Firestore,
  uid: string,
): Promise<{ added: number; skipped: number }> {
  const existing = await Promise.all(
    (["foods", "savedMeals"] as const).map((name) =>
      getDocs(list(db, uid, name)),
    ),
  );
  const taken = new Set(
    existing.flatMap((snapshot) => snapshot.docs.map((item) => item.ref.path)),
  );
  const batch = writeBatch(db);
  let added = 0;
  for (const [name, items] of [
    ["foods", starterFoods],
    ["savedMeals", starterMeals],
  ] as const)
    for (const item of items) {
      const ref = doc(list(db, uid, name), item.id);
      if (taken.has(ref.path)) continue;
      batch.set(ref, stored(item));
      added++;
    }
  if (added) await batch.commit();
  const total = starterFoods.length + starterMeals.length;
  return { added, skipped: total - added };
}
