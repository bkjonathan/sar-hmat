import { Timestamp } from "firebase-admin/firestore";
import { onDocumentWritten } from "firebase-functions/v2/firestore";

const retention = 30 * 86400000;
export const expiresAfterMonth = (instant) =>
  Timestamp.fromMillis(instant.toMillis() + retention);

export async function retainJournalWrite(after, uid) {
  if (!after?.exists) return;
  const value = after.data();
  if (!value.kind || value.schemaVersion !== 2 || value.expireAt) return;
  const receipt = value.receiptRequested === true;
  if (!value.deleted && !receipt) return;
  const db = after.ref.firestore;
  const owner = db.collection("users").doc(uid);
  const expiry = expiresAfterMonth(after.updateTime);
  await db.runTransaction(async (tx) => {
    // Events can be replayed or delivered after account deletion, later edits, or TTL.
    if ((await tx.get(db.collection("accountDeletions").doc(uid))).exists)
      return;
    const current = value.deleted ? await tx.get(after.ref) : undefined;
    if (receipt && expiry.toMillis() > Date.now()) {
      tx.set(owner.collection("journalReceipts").doc(value.writeId), {
        committedAt: after.updateTime,
        expireAt: expiry,
      });
    }
    if (
      current?.exists &&
      current.get("deleted") &&
      current.get("writeId") === value.writeId &&
      !current.get("expireAt")
    ) {
      tx.update(after.ref, { expireAt: expiresAfterMonth(value.deletedAt) });
    }
  });
}

function retentionTrigger(collection) {
  return onDocumentWritten(
    {
      region: "asia-southeast1",
      document: `users/{uid}/${collection}/{record}`,
      retry: true,
    },
    (event) => retainJournalWrite(event.data?.after, event.params.uid),
  );
}

export const retainCatalogueWrite = retentionTrigger("journal");
export const retainDiaryWrite = retentionTrigger("entries");
