import assert from "node:assert/strict";
import test from "node:test";
import { getAuth } from "firebase-admin/auth";
import { Timestamp } from "firebase-admin/firestore";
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
    const now = Timestamp.fromMillis(Date.UTC(2026, 11, 1));
    const batch = db.batch();
    batch.set(owner, { language: "en", createdAt: now });
    const logs = owner.collection("logs");
    for (let i = 1; i <= 205; i++) {
      const id = String(i).padStart(3, "0");
      batch.set(logs.doc(id), { date: "2026-12-01", name: "Rice" });
    }
    const meal = owner.collection("savedMeals").doc("m");
    batch.set(meal, { name: "Breakfast", items: [{ foodId: "f" }] });
    batch.set(owner.collection("settings").doc("ai"), { ownKey: "sealed" });
    const token = db.collection("menuOAuthTokens").doc();
    const grant = db.collection("oauthGrants").doc();
    const otherToken = db.collection("menuOAuthTokens").doc();
    batch.set(token, { uid: owner.id });
    batch.set(grant, { uid: owner.id });
    batch.set(otherToken, { uid: other.id });
    await batch.commit();

    const profile = await exportAccountPage(owner.id, { section: "profile" });
    assert.deepEqual(profile.records[0].value, {
      language: "en",
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    const meals = await exportAccountPage(owner.id, { section: "savedMeals" });
    assert.deepEqual(meals.records[0].value.items, [{ foodId: "f" }]);
    const ai = await exportAccountPage(owner.id, { section: "settings" });
    assert.deepEqual(ai.records[0].value, {
      ownGeminiKey: true,
      serverAccess: false,
    });
    const first = await exportAccountPage(owner.id, { section: "logs" });
    assert.equal(first.records.length, 200);
    const last = await exportAccountPage(owner.id, {
      section: "logs",
      after: first.after,
      readTime: first.readTime,
    });
    assert.equal(last.records.length, 5);
    assert.equal(last.after, null);
    await assert.rejects(exportAccountPage(owner.id, { section: "journal" }), {
      code: "invalid-argument",
    });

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
    for (const ref of [token, grant, owner, meal, logs.doc("001")])
      assert.equal((await ref.get()).exists, false);
    assert.ok((await deletionRef(owner.id).get()).get("completedAt"));
    assert.equal((await otherToken.get()).exists, true);
    await assert.rejects(auth.getUser(owner.id), {
      code: "auth/user-not-found",
    });
  },
);
