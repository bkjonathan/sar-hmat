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
        ["piece", "serving"].includes(item.portion.unit) !==
          (template.yield.method === "servings")
      ) {
        throw new HttpsError(
          "invalid-argument",
          "Choose a portion compatible with the recipe yield.",
        );
      }
      slots[key] =
        item.kind === "recipe" && item.portion.unit === "piece"
          ? { ...item, portion: { ...item.portion, unit: "serving" } }
          : item;
    }
  }
  return slots;
}

export function templateKey(item) {
  return `${item.kind === "recipe" ? "recipes" : "meals"}~${item.templateId}`;
}

export function describeSlots(slots, templates) {
  return Object.fromEntries(
    Object.entries(slots).map(([key, item]) => {
      if (item.kind === "dish") return [key, item];
      const template = templates.get(templateKey(item));
      return [
        key,
        {
          ...item,
          ...(template ? { name: template.name } : { unavailable: true }),
          ...(item.kind === "recipe" &&
          item.portion.unit === "piece" &&
          template?.yield.method === "servings"
            ? { portion: { amount: item.portion.amount, unit: "serving" } }
            : {}),
        },
      ];
    }),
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
    const keys = new Set(
      update.changes.flatMap((c) =>
        c.op === "set" && c.content.kind !== "dish"
          ? [templateKey(c.content)]
          : [],
      ),
    );
    for (const item of Object.values(saved.get("slots") ?? {}))
      if (item.kind !== "dish") keys.add(templateKey(item));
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
      Object.entries(slots).map(([key, item]) => {
        if (item.kind === "dish") return [key, item];
        const { name: _name, ...reference } = item;
        return [key, reference];
      }),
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
  await menuDatabase().runTransaction(async (tx) => {
    await assertAccountActive(uid, tx);
    tx.set(accountRef(uid).collection("settings").doc("planning"), {
      timeZone,
    });
  });
  return { timeZone };
}
