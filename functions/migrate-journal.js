import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { initializeApp } from "firebase-admin/app";
import { FieldPath, getFirestore } from "firebase-admin/firestore";
import { expiresAfterMonth } from "./journal-retention.js";
import { migrateMenuConnection } from "./menu-oauth.js";

function needsMigration(group, snapshot) {
  if (group === "menuConnections") return true;
  if (group === "journalReceipts") return !snapshot.get("expireAt");
  return snapshot.get("kind") === "entries" || !snapshot.get("schemaVersion");
}

export async function migrateRecord(group, ref) {
  if (group === "menuConnections") return migrateMenuConnection(ref);
  return ref.firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || !needsMigration(group, snapshot)) return;
    const value = snapshot.data();
    if (group === "journalReceipts") {
      transaction.update(ref, {
        expireAt: expiresAfterMonth(value.committedAt ?? snapshot.updateTime),
      });
      return;
    }
    const record = {
      ...value,
      schemaVersion: 2,
      revision: value.revision ?? 1,
      writeId: value.writeId ?? randomUUID(),
      updatedAt: value.updatedAt ?? snapshot.updateTime,
      ...(value.deleted && {
        deletedAt: snapshot.updateTime,
        expireAt: expiresAfterMonth(snapshot.updateTime),
      }),
    };
    if (value.kind === "entries") {
      if (
        ref.id !== `entries~${value.id}` ||
        (!value.deleted && !value.value?.date)
      )
        throw new Error(
          "Malformed legacy entry; repair it before continuing the migration.",
        );
      const target = ref.parent.parent.collection("entries").doc(value.id);
      const existing = await transaction.get(target);
      if (!existing.exists)
        transaction.create(target, {
          ...record,
          date:
            value.value?.date ??
            snapshot.updateTime.toDate().toISOString().slice(0, 10),
        });
      // A v2 editor may already have modified the migrated copy. Preserve it.
      transaction.delete(ref);
    } else {
      transaction.set(ref, record);
    }
  });
}

async function migrate(projectId, apply) {
  initializeApp({ projectId });
  const db = getFirestore();
  for (const group of ["menuConnections", "journal", "journalReceipts"]) {
    const collection = db
      .collectionGroup(group)
      .orderBy(FieldPath.documentId())
      .limit(200);
    let cursor;
    let count = 0;
    do {
      const page = await (cursor
        ? collection.startAfter(cursor)
        : collection
      ).get();
      for (const document of page.docs) {
        const segments = document.ref.path.split("/");
        if (
          segments.length !== 4 ||
          segments[0] !== "users" ||
          !needsMigration(group, document)
        )
          continue;
        if (apply) await migrateRecord(group, document.ref);
        count++;
      }
      cursor = page.size === 200 ? page.docs.at(-1) : undefined;
    } while (cursor);
    console.log(group, count, apply ? "processed" : "pending");
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [project, flag] = process.argv.slice(2);
  if (!project || !["--apply", "--dry-run"].includes(flag))
    throw new Error(
      "Usage: node functions/migrate-journal.js PROJECT_ID --dry-run|--apply",
    );
  await migrate(project, flag === "--apply");
}
