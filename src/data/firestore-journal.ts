import {
  collection,
  type DocumentData,
  doc,
  documentId,
  type Firestore,
  getDocFromServer,
  type QueryDocumentSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  assemblePlan,
  maxPlanParts,
  partId,
  planPartSize,
} from "../../functions/plan-parts.js";
import {
  type Collection,
  emptyJournal,
  type JournalData,
  type Mutation,
} from "../domain/journal.ts";

export const journalCollection = (database: Firestore, uid: string) =>
  collection(database, "users", uid, "journal");

export const recordKey = (mutation: Pick<Mutation, "collection" | "id">) =>
  `${mutation.collection}~${mutation.id}`;

export function receipt(database: Firestore, uid: string, id: string) {
  return doc(database, "users", uid, "journalReceipts", id);
}

// Legacy entry IDs sort before every catalogue and plan-part ID. The bound also
// keeps old entries out of cold-start reads during a migration.
export const catalogueQuery = (database: Firestore, uid: string) =>
  query(journalCollection(database, uid), where(documentId(), ">=", "foods~"));

export function entriesQuery(database: Firestore, uid: string, end: string) {
  const start = new Date(`${end}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return query(
    collection(database, "users", uid, "entries"),
    where("date", ">=", start.toISOString().slice(0, 10)),
    where("date", "<=", end),
  );
}

function target(
  database: Firestore,
  uid: string,
  item: Pick<Mutation, "collection" | "id">,
) {
  return item.collection === "entries"
    ? doc(database, "users", uid, "entries", item.id)
    : doc(journalCollection(database, uid), recordKey(item));
}

export async function wasCommitted(
  database: Firestore,
  uid: string,
  id: string,
  mutations: Mutation[],
) {
  if ((await getDocFromServer(receipt(database, uid, id))).exists())
    return true;
  // Snapshot triggers are asynchronous. Any member proves the entire atomic batch.
  for (const item of mutations) {
    const document = await getDocFromServer(target(database, uid, item));
    if (
      document.get("writeId") === id ||
      document.get("previousWriteId") === id
    )
      return true;
  }
  return false;
}

export type RecordBase = {
  revision: number;
  writeId: string | null;
  date?: string;
};
export type WriteBases = Record<string, RecordBase>;

export function writeJournal(
  database: Firestore,
  uid: string,
  mutations: Mutation[],
  writeId: string,
  recordReceipt: boolean,
  bases: WriteBases = {},
) {
  const batch = writeBatch(database);
  for (const [position, mutation] of mutations.entries()) {
    const { collection: kind, id, value } = mutation;
    const key = recordKey(mutation);
    const base = bases[key];
    const reference = target(database, uid, mutation);
    const revision = (base?.revision ?? 0) + 1;
    const metadata = {
      schemaVersion: 2,
      revision,
      updatedAt: serverTimestamp(),
      writeId,
    };
    const record = {
      ...metadata,
      kind,
      id,
      previousWriteId: base?.writeId ?? null,
      ...(position === 0 && recordReceipt && { receiptRequested: true }),
      ...(mutation.collection === "entries" && {
        date: mutation.value?.date ?? base?.date,
      }),
      ...(value
        ? { deleted: false, value }
        : { deleted: true, deletedAt: serverTimestamp() }),
    };
    if (mutation.collection === "meals" || mutation.collection === "recipes") {
      const plan = mutation.value;
      const allItems = plan?.items ?? [];
      const partCount = Math.ceil(allItems.length / planPartSize);
      if (partCount > maxPlanParts)
        throw new Error("Plan exceeds the supported size");
      for (let index = 1; index <= maxPlanParts; index++) {
        const part = doc(journalCollection(database, uid), partId(key, index));
        if (index > partCount) batch.delete(part);
        else
          batch.set(part, {
            ...metadata,
            parent: key,
            index,
            items: allItems.slice(
              (index - 1) * planPartSize,
              index * planPartSize,
            ),
          });
      }
      if (plan && partCount) {
        batch.set(reference, {
          ...record,
          partCount,
          value: { ...plan, items: [] },
        });
        continue;
      }
    }
    batch.set(reference, record);
  }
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
  const parts = new Map(
    documents
      .filter((doc) => doc.id.startsWith("part~"))
      .map((doc) => [doc.id, doc.data()]),
  );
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
      case "recipes": {
        const plan = assemblePlan(record, parts);
        if (plan) data[kind].push(plan);
        break;
      }
    }
  }
  return data;
}
