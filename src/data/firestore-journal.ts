import {
  collection,
  type DocumentData,
  deleteDoc,
  doc,
  type Firestore,
  getDocFromServer,
  type QueryDocumentSnapshot,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import {
  type Collection,
  emptyJournal,
  type JournalData,
  type Mutation,
} from "@/domain/journal";

export const journalCollection = (database: Firestore, uid: string) =>
  collection(database, "users", uid, "journal");

export const recordKey = (mutation: Pick<Mutation, "collection" | "id">) =>
  `${mutation.collection}~${mutation.id}`;

function receipt(database: Firestore, uid: string, id: string) {
  return doc(database, "users", uid, "journalReceipts", id);
}

export async function hasReceipt(database: Firestore, uid: string, id: string) {
  return (await getDocFromServer(receipt(database, uid, id))).exists();
}

export function consumeReceipt(database: Firestore, uid: string, id: string) {
  return deleteDoc(receipt(database, uid, id));
}

export function writeJournal(
  database: Firestore,
  uid: string,
  mutations: Mutation[],
  writeId: string,
  recordReceipt: boolean,
) {
  const batch = writeBatch(database);
  for (const mutation of mutations) {
    const { collection: kind, id, value } = mutation;
    const reference = doc(
      journalCollection(database, uid),
      recordKey(mutation),
    );
    // Tombstones are observable by the local listener until the server acknowledges the deletion.
    batch.set(
      reference,
      value
        ? { kind, id, deleted: false, value, writeId }
        : { kind, id, deleted: true, writeId },
    );
  }
  if (recordReceipt)
    batch.set(receipt(database, uid, writeId), {
      committedAt: serverTimestamp(),
    });
  return batch.commit();
}

export function readJournal(
  documents: QueryDocumentSnapshot<DocumentData>[],
): JournalData {
  const data: JournalData = {
    foods: [],
    goals: [],
    preferences: [],
    entries: [],
    meals: [],
    recipes: [],
  };
  for (const snapshot of documents) {
    const record = snapshot.data();
    const kind = record.kind as Collection;
    if (record.deleted || !Object.hasOwn(emptyJournal, kind)) continue;
    switch (kind) {
      case "foods":
        data.foods.push(record.value);
        break;
      case "goals":
        data.goals.push(record.value);
        break;
      case "preferences":
        data.preferences.push(record.value);
        break;
      case "entries":
        data.entries.push(record.value);
        break;
      case "meals":
        data.meals.push(record.value);
        break;
      case "recipes":
        data.recipes.push(record.value);
    }
  }
  return data;
}
