import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
  globalAttempt,
  globalPinFailures,
  globalPinWindowMs,
  keyHint,
  keyRejected,
  openKey,
  pinAttempt,
  pinAttempts,
  pinFingerprint,
  pinLockMs,
  sealKey,
  serverDailyLimit,
  serverUsage,
} from "./ai-access.js";

const secret = randomBytes(32).toString("base64");
const apiKey = "AIzaSyExampleExampleExampleExample1234";

test("a sealed Gemini key opens only for the same account and master key", () => {
  const sealed = sealKey(secret, "alice", apiKey);
  assert.equal(openKey(secret, "alice", sealed), apiKey);
  assert.ok(!JSON.stringify(sealed).includes(apiKey));
  assert.throws(() => openKey(secret, "bob", sealed));
  assert.throws(() =>
    openKey(randomBytes(32).toString("base64"), "alice", sealed),
  );
  assert.throws(() => sealKey("short", "alice", apiKey), /32 bytes/);
  assert.equal(keyHint(apiKey), "1234");
});

test("only key errors count as a rejected Gemini key", () => {
  assert.equal(keyRejected({ status: 403, message: "denied" }), true);
  assert.equal(
    keyRejected({
      status: 400,
      message: "API key not valid. Please pass a valid API key.",
    }),
    true,
  );
  assert.equal(
    keyRejected({ status: 400, message: "Invalid JSON schema" }),
    false,
  );
  assert.equal(keyRejected({ status: 500 }), false);
  assert.equal(keyRejected(undefined), false);
});

test("PIN fingerprints change when the PIN or master key changes", () => {
  const first = pinFingerprint(secret, "123456");
  assert.equal(first, pinFingerprint(secret, "123456"));
  assert.notEqual(first, pinFingerprint(secret, "123457"));
  assert.notEqual(
    first,
    pinFingerprint(randomBytes(32).toString("base64"), "123456"),
  );
});

test("five wrong PINs lock an account for fifteen minutes, even for the right PIN", () => {
  let state = {};
  const now = 1_000_000;
  for (let i = 1; i < pinAttempts; i++) {
    state = pinAttempt(state, now, false);
    assert.equal(state.failures, i);
    assert.equal(state.lockedUntil, 0);
  }
  state = pinAttempt(state, now, false);
  assert.equal(state.lockedUntil, now + pinLockMs);
  assert.equal(pinAttempt(state, now + 1, true).locked, true);
  const after = pinAttempt(state, now + pinLockMs, true);
  assert.deepEqual(after, { locked: false, lockedUntil: 0, failures: 0 });
  // A failure after an expired lock starts a fresh count.
  assert.equal(pinAttempt(state, now + pinLockMs, false).failures, 1);
});

test("wrong PINs across all accounts are capped per hour", () => {
  const start = 5_000_000;
  assert.equal(globalAttempt(undefined, start).blocked, false);
  const full = { windowStart: start, failures: globalPinFailures };
  assert.equal(globalAttempt(full, start + 1).blocked, true);
  const reset = globalAttempt(full, start + globalPinWindowMs);
  assert.deepEqual(reset, {
    blocked: false,
    windowStart: start + globalPinWindowMs,
    failures: 0,
  });
});

test("server-key use has a per-account daily budget that resets each UTC day", () => {
  const day = Date.parse("2026-12-03T10:00:00Z");
  const used = { usageDay: "2026-12-03", usageCount: serverDailyLimit - 1 };
  assert.deepEqual(serverUsage(used, day), {
    allowed: true,
    day: "2026-12-03",
    count: serverDailyLimit,
  });
  const spent = { usageDay: "2026-12-03", usageCount: serverDailyLimit };
  assert.equal(serverUsage(spent, day).allowed, false);
  const tomorrow = Date.parse("2026-12-04T00:00:01Z");
  assert.deepEqual(serverUsage(spent, tomorrow), {
    allowed: true,
    day: "2026-12-04",
    count: 1,
  });
});
