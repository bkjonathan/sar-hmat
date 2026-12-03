import { getAuth } from "firebase-admin/auth";
import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { assemblePlan, partId } from "./plan-parts.js";
import {
  accountRef,
  assertAccountActive,
  deletionRef,
  menuDatabase,
} from "./weekly-menu.js";

const exportPage = z.strictObject({
  section: z.enum(["journal", "entries", "weeklyMenus", "settings"]),
  after: z
    .string()
    .min(1)
    .max(1500)
    .regex(/^[^/]+$/)
    .optional(),
  readTime: z
    .strictObject({
      seconds: z.int().nonnegative(),
      nanoseconds: z.int().min(0).max(999999999),
    })
    .optional(),
});

// Use one server read time across all pages so mid-export edits cannot mix versions.
export async function exportAccountPage(uid, input) {
  const parsed = exportPage.safeParse(input);
  if (!parsed.success)
    throw new HttpsError("invalid-argument", "Invalid export page.");
  const { section, after, readTime } = parsed.data;
  const owner = accountRef(uid);
  const database = owner.firestore;
  await assertAccountActive(uid);
  const collection = owner.collection(section);
  let query = collection.orderBy(FieldPath.documentId());
  if (after) query = query.startAfter(after);
  else if (section === "journal") query = query.startAt("foods~");
  return database.runTransaction(
    async (tx) => {
      const snapshot = await tx.get(query.limit(26));
      const docs = snapshot.docs.slice(0, 25);
      const partRefs = docs.flatMap((doc) => {
        const record = doc.data();
        if (section !== "journal" || record.deleted || !record.partCount)
          return [];
        return Array.from({ length: record.partCount }, (_, index) =>
          collection.doc(partId(doc.id, index + 1)),
        );
      });
      const parts = partRefs.length ? await tx.getAll(...partRefs) : [];
      const byId = new Map(parts.map((part) => [part.id, part.data()]));
      const records = [];
      for (const doc of docs) {
        const record = doc.data();
        if (section === "journal" || section === "entries") {
          if (record.deleted || !record.value) continue;
          const value = assemblePlan(record, byId);
          if (!value)
            throw new HttpsError(
              "data-loss",
              "A saved template is missing a part.",
            );
          records.push({ section: record.kind, id: record.id, value });
        } else if (section === "weeklyMenus") {
          records.push({
            section,
            id: doc.id,
            value: {
              weekStart: doc.id,
              revision: record.revision,
              slots: record.slots,
            },
          });
        } else if (doc.id === "planning") {
          records.push({
            section,
            id: doc.id,
            value: { timeZone: record.timeZone },
          });
        } else if (doc.id === "ai") {
          // The sealed key lives elsewhere and is never exported.
          records.push({
            section,
            id: doc.id,
            value: {
              ownGeminiKey: Boolean(record.ownKey),
              serverAccess: Boolean(record.serverAccess),
            },
          });
        }
      }
      return {
        records,
        after: snapshot.size > 25 ? docs.at(-1).id : null,
        readTime: readTime ?? {
          seconds: snapshot.readTime.seconds,
          nanoseconds: snapshot.readTime.nanoseconds,
        },
      };
    },
    readTime === undefined
      ? { readOnly: true }
      : {
          readOnly: true,
          readTime: new Timestamp(readTime.seconds, readTime.nanoseconds),
        },
  );
}

export async function requestAccountDeletion(auth) {
  const signedIn = auth.token.auth_time;
  if (typeof signedIn !== "number" || signedIn < Date.now() / 1000 - 300)
    throw new HttpsError(
      "failed-precondition",
      "Sign in again to delete your account.",
    );
  const ref = deletionRef(auth.uid);
  await ref.firestore.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).exists)
      tx.create(ref, { requestedAt: FieldValue.serverTimestamp() });
  });
  return { requested: true };
}

async function clearOwnedTokens(uid, collection) {
  const db = menuDatabase();
  const query = db.collection(collection).where("uid", "==", uid).limit(200);
  for (;;) {
    const page = await query.get();
    if (page.empty) return;
    const batch = db.batch();
    for (const doc of page.docs) batch.delete(doc.ref);
    await batch.commit();
  }
}

export async function eraseAccount(uid) {
  const request = deletionRef(uid);
  const marker = await request.get();
  if (!marker.exists || marker.get("completedAt")) return;
  const auth = getAuth();
  async function ignoreMissing(operation) {
    try {
      await operation;
    } catch (error) {
      if (error.code !== "auth/user-not-found") throw error;
    }
  }
  await ignoreMissing(auth.updateUser(uid, { disabled: true }));
  await Promise.all([
    menuDatabase().recursiveDelete(accountRef(uid)),
    clearOwnedTokens(uid, "oauthGrants"),
    clearOwnedTokens(uid, "menuOAuthTokens"),
  ]);
  await ignoreMissing(auth.deleteUser(uid));
  // Keep the fence beyond every outstanding receipt/tombstone event and ID token.
  await request.set({
    completedAt: FieldValue.serverTimestamp(),
    expireAt: Timestamp.fromMillis(Date.now() + 31 * 24 * 60 * 60 * 1000),
  });
}
