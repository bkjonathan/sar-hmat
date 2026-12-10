import { getAuth } from "firebase-admin/auth";
import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import {
  accountRef,
  assertAccountActive,
  deletionRef,
  menuDatabase,
} from "./weekly-menu.js";

export const exportSections = [
  "profile",
  "foods",
  "savedMeals",
  "logs",
  "weeks",
  "settings",
];
const pageSize = 200;

const exportPage = z.strictObject({
  section: z.enum(exportSections),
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

/** Document data with timestamps as ISO strings, so it survives JSON. */
function plain(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, plain(item)]),
    );
  return value;
}

function record(section, doc) {
  if (section !== "settings")
    return { section, id: doc.id, value: plain(doc.data()) };
  // The sealed Gemini key lives elsewhere and is never exported.
  return {
    section,
    id: doc.id,
    value: {
      ownGeminiKey: Boolean(doc.get("ownKey")),
      serverAccess: Boolean(doc.get("serverAccess")),
    },
  };
}

// One server read time across all pages, so edits made mid-export cannot mix versions.
export async function exportAccountPage(uid, input) {
  const parsed = exportPage.safeParse(input);
  if (!parsed.success)
    throw new HttpsError("invalid-argument", "Invalid export page.");
  const { section, after, readTime } = parsed.data;
  const owner = accountRef(uid);
  await assertAccountActive(uid);
  return owner.firestore.runTransaction(
    async (tx) => {
      let docs;
      let more = false;
      let time;
      if (section === "profile") {
        const doc = await tx.get(owner);
        docs = doc.exists ? [doc] : [];
        time = doc.readTime;
      } else {
        let query = owner.collection(section).orderBy(FieldPath.documentId());
        if (after) query = query.startAfter(after);
        const snapshot = await tx.get(query.limit(pageSize + 1));
        docs = snapshot.docs.slice(0, pageSize);
        more = snapshot.size > pageSize;
        time = snapshot.readTime;
      }
      return {
        records: docs.map((doc) => record(section, doc)),
        after: more ? docs.at(-1).id : null,
        readTime: readTime ?? {
          seconds: time.seconds,
          nanoseconds: time.nanoseconds,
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
    clearOwnedTokens(uid, "menuPreviews"),
  ]);
  await ignoreMissing(auth.deleteUser(uid));
  // Keep the fence past every ID token and queued offline write from that account.
  await request.set({
    completedAt: FieldValue.serverTimestamp(),
    expireAt: Timestamp.fromMillis(Date.now() + 31 * 24 * 60 * 60 * 1000),
  });
}
