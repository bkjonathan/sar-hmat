import { createHash } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { weekOf } from "./menu-calendar.js";
import { maxSlotItems, packSlot, slotItems } from "./menu-slots.js";

// Long enough for any client retry, short enough that receipts do not pile up.
export const receiptLifetimeMs = 7 * 24 * 60 * 60000;

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const meal = z.enum(["breakfast", "lunch", "dinner", "snack"]);
const date = z.iso.date();
const slot = z.strictObject({ date, meal });
const name = z.string().trim().min(1).max(160);
const portion = z.strictObject({
  amount: z.number().positive().max(100000000),
  unit: z.enum(["g", "kg", "serving", "piece"]),
});
const content = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("dish"), name }),
  z.strictObject({ kind: z.literal("meal"), templateId: id }),
  z.strictObject({ kind: z.literal("recipe"), templateId: id, portion }),
]);
export const updateSchema = z.strictObject({
  weekStart: date,
  expectedRevision: z.int().nonnegative(),
  requestId: id,
  changes: z
    .array(
      z.discriminatedUnion("op", [
        // Without an index, set replaces every item in the slot.
        slot.extend({
          op: z.literal("set"),
          content,
          index: z
            .int()
            .min(0)
            .max(maxSlotItems - 1)
            .optional(),
        }),
        slot.extend({ op: z.literal("add"), content }),
        slot.extend({
          op: z.literal("remove"),
          index: z
            .int()
            .min(0)
            .max(maxSlotItems - 1),
        }),
        slot.extend({ op: z.literal("clear") }),
        slot.extend({ op: z.literal("swap"), with: slot }),
      ]),
    )
    .min(1)
    .max(28),
});

export function validateUpdate(input) {
  const result = updateSchema.safeParse(input);
  if (!result.success)
    throw new HttpsError("invalid-argument", "Invalid menu update.");
  const { weekStart, changes } = result.data;
  if (
    weekOf(weekStart) !== weekStart ||
    changes.some(
      (change) =>
        weekOf(change.date) !== weekStart ||
        (change.op === "swap" && weekOf(change.with.date) !== weekStart),
    )
  )
    throw new HttpsError(
      "invalid-argument",
      "Choose dates within one Monday–Sunday week.",
    );
  return result.data;
}

function slotKey(slot) {
  return `${slot.date}_${slot.meal}`;
}

function slotContent(item, templates) {
  if (item.kind === "dish") return item;
  const template = templates.get(templateKey(item));
  if (!template)
    throw new HttpsError(
      "failed-precondition",
      "Choose an available template.",
    );
  if (
    item.kind === "recipe" &&
    ["piece", "serving"].includes(item.portion.unit) !==
      (template.yield.method === "servings")
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Choose a portion compatible with the recipe yield.",
    );
  }
  return item.kind === "recipe" && item.portion.unit === "piece"
    ? { ...item, portion: { ...item.portion, unit: "serving" } }
    : item;
}

function missingItem() {
  return new HttpsError(
    "failed-precondition",
    "Choose an item in this meal. Read the latest week first.",
  );
}

export function applyChanges(previous, changes, templates) {
  const slots = new Map(
    Object.entries(previous).map(([key, value]) => [key, slotItems(value)]),
  );
  function put(key, items) {
    if (items.length) slots.set(key, items);
    else slots.delete(key);
  }
  for (const change of changes) {
    const key = slotKey(change);
    const items = slots.get(key) ?? [];
    if (change.op === "swap") {
      const other = slotKey(change.with);
      put(key, slots.get(other) ?? []);
      put(other, items);
    } else if (change.op === "clear") {
      put(key, []);
    } else if (change.op === "remove") {
      if (change.index >= items.length) throw missingItem();
      put(
        key,
        items.filter((_, index) => index !== change.index),
      );
    } else {
      const item = slotContent(change.content, templates);
      if (change.op === "add") {
        if (items.length >= maxSlotItems)
          throw new HttpsError(
            "failed-precondition",
            `A meal holds up to ${maxSlotItems} items.`,
          );
        put(key, [...items, item]);
      } else if (change.index === undefined) {
        put(key, [item]);
      } else {
        if (change.index >= items.length) throw missingItem();
        put(
          key,
          items.map((saved, index) => (index === change.index ? item : saved)),
        );
      }
    }
  }
  return Object.fromEntries(
    [...slots].map(([key, list]) => [key, packSlot(list)]),
  );
}

export function templateKey(item) {
  return `${item.kind === "recipe" ? "recipes" : "meals"}~${item.templateId}`;
}

function describeItem(item, templates) {
  if (item.kind === "dish") return item;
  const template = templates.get(templateKey(item));
  return {
    ...item,
    ...(template ? { name: template.name } : { unavailable: true }),
    ...(item.kind === "recipe" &&
    item.portion.unit === "piece" &&
    template?.yield.method === "servings"
      ? { portion: { amount: item.portion.amount, unit: "serving" } }
      : {}),
  };
}

/** Connector output: every slot is a list, whichever form it is stored in. */
export function describeSlots(slots, templates) {
  return Object.fromEntries(
    Object.entries(slots).map(([key, value]) => [
      key,
      slotItems(value).map((item) => describeItem(item, templates)),
    ]),
  );
}

/** Saved meal and recipe keys referenced anywhere in the slots. */
export function slotTemplateKeys(slots) {
  return Object.values(slots).flatMap((value) =>
    slotItems(value).flatMap((item) =>
      item.kind === "dish" ? [] : [templateKey(item)],
    ),
  );
}

export function menuDatabase() {
  const app =
    getApps().find((candidate) => candidate.name === "[DEFAULT]") ??
    initializeApp();
  return getFirestore(app);
}

export function accountRef(uid) {
  return menuDatabase().collection("users").doc(uid);
}

export function deletionRef(uid) {
  return menuDatabase().collection("accountDeletions").doc(uid);
}

export async function assertAccountActive(uid, transaction) {
  const ref = deletionRef(uid);
  const deletion = transaction ? await transaction.get(ref) : await ref.get();
  if (deletion.exists)
    throw new HttpsError(
      "failed-precondition",
      "Account deletion is in progress.",
    );
}

export async function updateMenu(uid, input) {
  const update = validateUpdate(input);
  const owner = accountRef(uid);
  const menu = owner.collection("weeklyMenus").doc(update.weekStart);
  const receipt = menu.collection("receipts").doc(update.requestId);
  // Zod parses object keys in schema order, including nested changes.
  const digest = createHash("sha256")
    .update(JSON.stringify(update))
    .digest("hex");
  return owner.firestore.runTransaction(async (transaction) => {
    await assertAccountActive(uid, transaction);
    const [saved, recorded] = await transaction.getAll(menu, receipt);
    if (recorded.exists) {
      if (recorded.get("digest") !== digest)
        throw new HttpsError("already-exists", "Request ID already used.");
      return recorded.get("result");
    }
    const revision = saved.get("revision") ?? 0;
    if (revision !== update.expectedRevision)
      throw new HttpsError("aborted", "Review the updated week.");
    const keys = new Set([
      ...update.changes.flatMap((c) =>
        (c.op === "set" || c.op === "add") && c.content.kind !== "dish"
          ? [templateKey(c.content)]
          : [],
      ),
      ...slotTemplateKeys(saved.get("slots") ?? {}),
    ]);
    const refs = [...keys].map((key) => owner.collection("journal").doc(key));
    const records = refs.length ? await transaction.getAll(...refs) : [];
    const templates = new Map(
      records
        .filter((r) => r.exists && !r.get("deleted"))
        .map((r) => [r.id, r.get("value")]),
    );
    const slots = applyChanges(
      saved.get("slots") ?? {},
      update.changes,
      templates,
    );
    // Template IDs are authoritative. Only free-text dishes store a name.
    const storedSlots = Object.fromEntries(
      Object.entries(slots).map(([key, value]) => [
        key,
        packSlot(
          slotItems(value).map((item) => {
            if (item.kind === "dish") return item;
            const { name: _name, ...reference } = item;
            return reference;
          }),
        ),
      ]),
    );
    const result = {
      weekStart: update.weekStart,
      revision: revision + 1,
      slots: describeSlots(slots, templates),
    };
    transaction.set(menu, {
      ...result,
      slots: storedSlots,
      schemaVersion: 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(receipt, {
      digest,
      result,
      expiresAt: Timestamp.fromMillis(Date.now() + receiptLifetimeMs),
    });
    return result;
  });
}

export async function setMenuZone(uid, input) {
  const result = z
    .strictObject({ timeZone: z.string().min(1).max(100) })
    .safeParse(input);
  if (!result.success)
    throw new HttpsError("invalid-argument", "Choose a time zone.");
  let timeZone;
  try {
    timeZone = new Intl.DateTimeFormat("en", {
      timeZone: result.data.timeZone,
    }).resolvedOptions().timeZone;
  } catch {
    throw new HttpsError("invalid-argument", "Choose a valid time zone.");
  }
  await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    tx.set(accountRef(uid).collection("settings").doc("planning"), {
      timeZone,
    });
  });
  return { timeZone };
}
