import assert from "node:assert/strict";
import test from "node:test";
import { getAuth } from "firebase-admin/auth";
import {
  eraseAccount,
  exportAccountPage,
  requestAccountDeletion,
} from "./account-data.js";
import { accountRef, deletionRef, updateMenu } from "./weekly-menu.js";

test(
  "account export reads all pages and deletion erases only the confirmed user and their tokens",
  {
    skip: !(
      process.env.FIRESTORE_EMULATOR_HOST &&
      process.env.FIREBASE_AUTH_EMULATOR_HOST
    ),
  },
  async () => {
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    const owner = accountRef(crypto.randomUUID());
    const other = accountRef(crypto.randomUUID());
    const db = owner.firestore;
    const auth = getAuth();
    await auth.createUser({ uid: owner.id });
    const batch = db.batch();
    const diary = owner.collection("entries");
    for (let i = 1; i <= 27; i++) {
      const id = String(i).padStart(3, "0");
      batch.set(diary.doc(id), {
        kind: "entries",
        id,
        value: { id, date: "2025-01-01" },
      });
    }
    const plan = owner.collection("journal").doc("meals~m");
    batch.set(plan, {
      kind: "meals",
      id: "m",
      writeId: "w",
      partCount: 1,
      value: { id: "m", items: [] },
    });
    batch.set(owner.collection("journal").doc("part~meals~m~1"), {
      writeId: "w",
      items: [{ foodId: "f" }],
    });
    const token = db.collection("menuOAuthTokens").doc();
    const grant = db.collection("oauthGrants").doc();
    const otherToken = db.collection("menuOAuthTokens").doc();
    batch.set(token, { uid: owner.id });
    batch.set(grant, { uid: owner.id });
    batch.set(otherToken, { uid: other.id });
    const nested = owner
      .collection("weeklyMenus")
      .doc("2026-01-01")
      .collection("receipts")
      .doc("receipt");
    batch.set(nested, { digest: "test" });
    await batch.commit();
    const templates = await exportAccountPage(owner.id, { section: "journal" });
    assert.deepEqual(templates.records[0].value.items, [{ foodId: "f" }]);
    const first = await exportAccountPage(owner.id, { section: "entries" });
    assert.equal(first.records.length, 25);
    const last = await exportAccountPage(owner.id, {
      section: "entries",
      after: first.after,
      readTime: first.readTime,
    });
    assert.equal(last.records.length, 2);
    assert.equal(last.after, null);
    await assert.rejects(
      requestAccountDeletion({ uid: owner.id, token: { auth_time: 0 } }),
      { code: "failed-precondition" },
    );
    await requestAccountDeletion({
      uid: owner.id,
      token: { auth_time: Math.floor(Date.now() / 1000) },
    });
    const clear = { date: "2026-11-30", meal: "lunch", op: "clear" };
    await assert.rejects(
      updateMenu(owner.id, {
        weekStart: "2026-11-30",
        expectedRevision: 0,
        changes: [clear],
      }),
      { code: "failed-precondition" },
    );
    await eraseAccount(owner.id);
    await eraseAccount(owner.id);
    for (const ref of [token, grant, nested, plan, diary.doc("001")])
      assert.equal((await ref.get()).exists, false);
    assert.ok((await deletionRef(owner.id).get()).get("completedAt"));
    assert.equal((await otherToken.get()).exists, true);
    await assert.rejects(auth.getUser(owner.id), {
      code: "auth/user-not-found",
    });
  },
);
