import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { retainJournalWrite } from "./journal-retention.js";
import { migrateRecord } from "./migrate-journal.js";
import { accountRef } from "./weekly-menu.js";

test(
  "legacy diary migration is atomic and rerunnable and preserves later edits",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    const owner = accountRef(randomUUID());
    const old = owner.collection("journal").doc("entries~entry");
    const target = owner.collection("entries").doc("entry");
    const value = { id: "entry", date: "2026-12-02", meal: "lunch" };
    const legacy = { kind: "entries", id: value.id, deleted: false, value };
    await old.set(legacy);
    await migrateRecord("journal", old);
    assert.equal((await old.get()).exists, false);
    const current = (await target.get()).data();
    assert.deepEqual(current.value, value);
    assert.equal(current.date, value.date);
    assert.equal(current.revision, 1);
    assert.equal(current.schemaVersion, 2);
    await target.update({ revision: 2, writeId: "edited" });
    await old.set(legacy);
    await migrateRecord("journal", old);
    await migrateRecord("journal", old);
    assert.equal((await target.get()).get("writeId"), "edited");
    const receipt = owner.collection("journalReceipts").doc("legacy");
    const committedAt = Timestamp.fromMillis(Date.now() - 1000);
    await receipt.set({ committedAt });
    await migrateRecord("journalReceipts", receipt);
    assert.equal(
      (await receipt.get()).get("expireAt").toMillis(),
      committedAt.toMillis() + 30 * 86400000,
    );
  },
);

test(
  "server receipts and tombstone expiry withstand duplicate and out-of-order events",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    const owner = accountRef(randomUUID());
    const ref = owner.collection("entries").doc("entry");
    const deletedAt = Timestamp.now();
    await ref.set({
      kind: "entries",
      schemaVersion: 2,
      deleted: true,
      deletedAt,
      receiptRequested: true,
      writeId: "deleted",
    });
    const deleted = await ref.get();
    await retainJournalWrite(deleted, owner.id);
    assert.equal(
      (await ref.get()).get("expireAt").toMillis(),
      deletedAt.toMillis() + 30 * 86400000,
    );
    const receipt = await owner
      .collection("journalReceipts")
      .doc("deleted")
      .get();
    assert.equal(
      receipt.get("expireAt").toMillis(),
      Math.floor(deleted.updateTime.toMillis() + 30 * 86400000),
    );
    await ref.set({
      kind: "entries",
      schemaVersion: 2,
      deleted: false,
      writeId: "restored",
    });
    await retainJournalWrite(deleted, owner.id);
    assert.equal((await ref.get()).get("expireAt"), undefined);
  },
);
