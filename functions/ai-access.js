import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import {
  accountRef,
  assertAccountActive,
  menuDatabase,
} from "./weekly-menu.js";

// A user's own Gemini key always wins. Without one, the owner's server key is
// available only to accounts that entered the current access PIN.
export const geminiModel = "gemini-3.5-flash-lite";
export const pinAttempts = 5;
export const pinLockMs = 15 * 60000;
// Across all accounts, so new sign-ups cannot share the PIN search space.
export const globalPinFailures = 100;
export const globalPinWindowMs = 60 * 60000;
export const serverDailyLimit = 100;

const apiKeyInput = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,200}$/);
const pinInput = z.string().regex(/^\d{6}$/);

function masterKey(secret) {
  const key = Buffer.from(secret ?? "", "base64");
  if (key.length !== 32)
    throw new Error("AI_KEY_ENCRYPTION_KEY must be 32 bytes in base64.");
  return key;
}

const associated = (uid) => Buffer.from(`sarhmat-gemini-key:${uid}`);

/** AES-256-GCM, bound to the account so a sealed key cannot be moved to another user. */
export function sealKey(secret, uid, apiKey) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(secret), iv);
  cipher.setAAD(associated(uid));
  const ciphertext = Buffer.concat([
    cipher.update(apiKey, "utf8"),
    cipher.final(),
  ]);
  return {
    version: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

export function openKey(secret, uid, sealed) {
  if (sealed?.version !== 1) throw new Error("Unsupported sealed key.");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    masterKey(secret),
    Buffer.from(sealed.iv, "base64"),
  );
  decipher.setAAD(associated(uid));
  decipher.setAuthTag(Buffer.from(sealed.tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(sealed.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/** Changing the server PIN changes this value and revokes every earlier grant. */
export function pinFingerprint(secret, pin) {
  return createHmac("sha256", masterKey(secret))
    .update(`sarhmat-ai-pin:${pin}`)
    .digest("hex");
}

function sameFingerprint(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function keyHint(apiKey) {
  return apiKey.slice(-4);
}

/** Pure lockout bookkeeping for one account. */
export function pinAttempt(state, now, success) {
  const lockedUntil = state?.lockedUntil ?? 0;
  if (lockedUntil > now) return { locked: true, lockedUntil, failures: 0 };
  if (success) return { locked: false, lockedUntil: 0, failures: 0 };
  const failures = (lockedUntil ? 0 : (state?.failures ?? 0)) + 1;
  return failures >= pinAttempts
    ? { locked: false, lockedUntil: now + pinLockMs, failures: 0 }
    : { locked: false, lockedUntil: 0, failures };
}

/** Pure sliding-hour budget for wrong PINs across every account. */
export function globalAttempt(state, now) {
  const fresh = !state || now - state.windowStart >= globalPinWindowMs;
  const failures = fresh ? 0 : state.failures;
  return {
    blocked: failures >= globalPinFailures,
    windowStart: fresh ? now : state.windowStart,
    failures,
  };
}

const utcDay = (now) => new Date(now).toISOString().slice(0, 10);

/** Pure per-account daily budget for the owner's server key. */
export function serverUsage(state, now) {
  const day = utcDay(now);
  const count = state?.usageDay === day ? (state.usageCount ?? 0) : 0;
  return { allowed: count < serverDailyLimit, day, count: count + 1 };
}

const statusRef = (uid) => accountRef(uid).collection("settings").doc("ai");
const sealedRef = (uid) =>
  accountRef(uid).collection("private").doc("geminiKey");
const accessRef = (uid) =>
  accountRef(uid).collection("private").doc("aiAccess");
const guardRef = () => menuDatabase().collection("aiAccessGuard").doc("pin");

/** Gemini answers a bad key with 400 "API key not valid", or 401/403. */
export function keyRejected(error) {
  return (
    [401, 403].includes(error?.status) ||
    (error?.status === 400 && /api[ _]?key/i.test(String(error?.message)))
  );
}

export async function verifyGeminiKey(apiKey) {
  const gemini = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 10000, retryOptions: { attempts: 1 } },
  });
  try {
    await gemini.models.get({ model: geminiModel });
  } catch (error) {
    if (keyRejected(error) || error?.status === 404)
      throw new HttpsError("permission-denied", "gemini-key-rejected");
    throw new HttpsError("unavailable", "Gemini could not check this key.");
  }
}

export async function saveGeminiKey(uid, input, encryptionSecret) {
  const parsed = apiKeyInput.safeParse(input?.apiKey);
  if (!parsed.success)
    throw new HttpsError("invalid-argument", "Enter a Gemini API key.");
  const apiKey = parsed.data;
  await verifyGeminiKey(apiKey);
  const sealed = sealKey(encryptionSecret, uid, apiKey);
  const hint = keyHint(apiKey);
  await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    tx.set(sealedRef(uid), {
      ...sealed,
      savedAt: FieldValue.serverTimestamp(),
    });
    tx.set(
      statusRef(uid),
      {
        ownKey: true,
        keyHint: hint,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
  return { ownKey: true, keyHint: hint };
}

export async function removeGeminiKey(uid) {
  await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    tx.delete(sealedRef(uid));
    tx.set(
      statusRef(uid),
      {
        ownKey: false,
        keyHint: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
  return { ownKey: false };
}

export async function connectServerAi(uid, input, { pin, encryptionSecret }) {
  const parsed = pinInput.safeParse(input?.pin);
  if (!parsed.success)
    throw new HttpsError("invalid-argument", "Enter the 6-digit PIN.");
  if (!pinInput.safeParse(pin).success)
    throw new HttpsError("failed-precondition", "Server AI is not available.");
  const expected = pinFingerprint(encryptionSecret, pin);
  const offered = pinFingerprint(encryptionSecret, parsed.data);
  const success = sameFingerprint(expected, offered);
  const now = Date.now();
  const outcome = await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    const [access, guard] = await tx.getAll(accessRef(uid), guardRef());
    const budget = globalAttempt(guard.data(), now);
    const attempt = pinAttempt(access.data(), now, success);
    if (attempt.locked)
      return { result: "locked", lockedUntil: attempt.lockedUntil };
    if (!success && budget.blocked) return { result: "busy" };
    if (success) {
      tx.set(
        accessRef(uid),
        {
          fingerprint: expected,
          grantedAt: FieldValue.serverTimestamp(),
          failures: 0,
          lockedUntil: 0,
        },
        { merge: true },
      );
      tx.set(
        statusRef(uid),
        { serverAccess: true, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      return { result: "connected" };
    }
    tx.set(guardRef(), {
      windowStart: budget.windowStart,
      failures: budget.failures + 1,
    });
    tx.set(
      accessRef(uid),
      { failures: attempt.failures, lockedUntil: attempt.lockedUntil },
      { merge: true },
    );
    return attempt.lockedUntil
      ? { result: "locked", lockedUntil: attempt.lockedUntil }
      : { result: "wrong", remaining: pinAttempts - attempt.failures };
  });
  if (outcome.result === "connected") return { serverAccess: true };
  if (outcome.result === "wrong")
    throw new HttpsError("permission-denied", "wrong-pin", {
      remaining: outcome.remaining,
    });
  throw new HttpsError("resource-exhausted", "pin-locked", {
    lockedUntil: outcome.lockedUntil ?? now + globalPinWindowMs,
  });
}

export async function disconnectServerAi(uid) {
  await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    tx.set(
      accessRef(uid),
      { fingerprint: FieldValue.delete() },
      { merge: true },
    );
    tx.set(
      statusRef(uid),
      { serverAccess: false, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  });
  return { serverAccess: false };
}

/**
 * Chooses the key for one Gemini request: the account's own key, otherwise the
 * server key for a current PIN grant within today's budget.
 */
export async function resolveGeminiKey(
  uid,
  { serverKey, pin, encryptionSecret },
) {
  const sealed = await sealedRef(uid).get();
  if (sealed.exists) {
    try {
      return {
        apiKey: openKey(encryptionSecret, uid, sealed.data()),
        owner: "user",
      };
    } catch {
      throw new HttpsError("failed-precondition", "ai-key-unreadable");
    }
  }
  const current = pinInput.safeParse(pin).success
    ? pinFingerprint(encryptionSecret, pin)
    : undefined;
  const now = Date.now();
  const outcome = await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    const access = await tx.get(accessRef(uid));
    const state = access.data();
    if (!current || !sameFingerprint(state?.fingerprint, current)) {
      if (state?.fingerprint) {
        // The PIN was rotated. Retire the stale grant so Settings shows it.
        tx.set(
          accessRef(uid),
          { fingerprint: FieldValue.delete() },
          { merge: true },
        );
        tx.set(statusRef(uid), { serverAccess: false }, { merge: true });
      }
      return "setup";
    }
    const usage = serverUsage(state, now);
    if (!usage.allowed) return "limit";
    tx.set(
      accessRef(uid),
      { usageDay: usage.day, usageCount: usage.count },
      { merge: true },
    );
    return "server";
  });
  if (outcome === "limit")
    throw new HttpsError("resource-exhausted", "ai-daily-limit");
  if (outcome === "setup")
    throw new HttpsError("failed-precondition", "ai-setup-required");
  return { apiKey: serverKey, owner: "server" };
}
