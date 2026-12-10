// Two-step writes for the chat connector. A write tool called without a
// confirmToken saves nothing: it returns a preview and a token. Only a second
// call with the same arguments and that token saves, once, within
// confirmMinutes. menuPreviews/{sha256(token)} is server-only.
import { createHash, randomBytes } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import {
  accountRef,
  assertAccountActive,
  menuDatabase,
} from "./weekly-menu.js";

export const confirmMinutes = 10;
export const confirmToken = z.string().min(1).max(100).optional();

const hash = (value) => createHash("sha256").update(value).digest("hex");
const previewRef = (token) =>
  menuDatabase().collection("menuPreviews").doc(hash(token));

/** Stores a preview of this exact tool input; returns its token. */
async function issueConfirmation(uid, tool, input) {
  const token = randomBytes(24).toString("base64url");
  const expiresAt = Date.now() + confirmMinutes * 60 * 1000;
  await previewRef(token).create({
    uid,
    tool,
    input: hash(JSON.stringify(input)),
    expiresAt: Timestamp.fromMillis(expiresAt),
  });
  return { confirmToken: token, expiresAt: new Date(expiresAt).toISOString() };
}

/**
 * Checks the token in a transaction, before its writes, and returns the
 * preview to delete with them so the token works only once.
 */
async function checkConfirmation(transaction, uid, tool, input, token) {
  const ref = previewRef(token);
  const preview = (await transaction.get(ref)).data();
  if (
    preview?.uid !== uid ||
    preview.tool !== tool ||
    preview.input !== hash(JSON.stringify(input)) ||
    preview.expiresAt.toMillis() <= Date.now()
  )
    throw new HttpsError(
      "failed-precondition",
      "This confirmToken is used, expired or for different arguments. Call again without confirmToken, show the new preview and ask the user again.",
    );
  return ref;
}

/**
 * Without a token, checks the input and returns a preview and a confirmToken;
 * with the token from that preview, saves. prepare reads in the transaction
 * and returns the summary and a save function that writes and returns the ID.
 */
export async function previewOrSave(uid, tool, input, token, prepare) {
  const owner = accountRef(uid);
  const result = await owner.firestore.runTransaction(async (transaction) => {
    await assertAccountActive(uid, transaction);
    const preview =
      token && (await checkConfirmation(transaction, uid, tool, input, token));
    const { summary, save } = await prepare(owner, transaction);
    if (!preview) return { status: "preview", ...summary };
    transaction.delete(preview);
    return { status: "saved", ...summary, ...save() };
  });
  return result.status === "preview"
    ? { ...result, ...(await issueConfirmation(uid, tool, input)) }
    : result;
}
