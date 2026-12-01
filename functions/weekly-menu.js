import { createHash } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { weekOf } from "./menu-calendar.js";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const meal = z.enum(["breakfast", "lunch", "dinner", "snack"]);
const date = z.iso.date();
const slot = z.strictObject({ date, meal });
const name = z.string().trim().min(1).max(160);
const portion = z.strictObject({
  amount: z.number().positive().max(100000000),
  unit: z.enum(["g", "kg", "piece"]),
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
        slot.extend({ op: z.literal("set"), content }),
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

export function applyChanges(previous, changes, templates) {
  const slots = { ...previous };
  function put(key, value) {
    if (value) slots[key] = value;
    else delete slots[key];
  }
  for (const change of changes) {
    const key = slotKey(change);
    if (change.op === "swap") {
      const other = slotKey(change.with);
      const saved = slots[key];
      put(key, slots[other]);
      put(other, saved);
    } else if (change.op === "clear") {
      delete slots[key];
    } else {
      const item = change.content;
      if (item.kind === "dish") {
        slots[key] = item;
        continue;
      }
      const template = templates.get(templateKey(item));
      if (!template)
        throw new HttpsError(
          "failed-precondition",
          "Choose an available template.",
        );
      if (
        item.kind === "recipe" &&
        (item.portion.unit === "piece") !==
          (template.yield.method === "servings")
      ) {
        throw new HttpsError(
          "invalid-argument",
          "Choose a portion compatible with the recipe yield.",
        );
      }
      slots[key] = { ...item, name: template.name };
    }
  }
  return slots;
}

function templateKey(item) {
  return `${item.kind === "recipe" ? "recipes" : "meals"}~${item.templateId}`;
}

export function menuDatabase() {
  const app = getApps()[0] ?? initializeApp();
  return getFirestore(app);
}

export function accountRef(uid) {
  return menuDatabase().collection("users").doc(uid);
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
    const [saved, recorded] = await transaction.getAll(menu, receipt);
    if (recorded.exists) {
      if (recorded.get("digest") !== digest)
        throw new HttpsError("already-exists", "Request ID already used.");
      return recorded.get("result");
    }
    const revision = saved.get("revision") ?? 0;
    if (revision !== update.expectedRevision)
      throw new HttpsError("aborted", "Review the updated week.");
    const keys = new Set(
      update.changes.flatMap((c) =>
        c.op === "set" && c.content.kind !== "dish"
          ? [templateKey(c.content)]
          : [],
      ),
    );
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
    const result = {
      weekStart: update.weekStart,
      revision: revision + 1,
      slots,
    };
    transaction.set(menu, {
      ...result,
      schemaVersion: 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(receipt, { digest, result });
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
  await accountRef(uid)
    .collection("settings")
    .doc("planning")
    .set({ timeZone });
  return { timeZone };
}
