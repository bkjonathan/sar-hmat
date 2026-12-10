import { getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { weekOf } from "./menu-calendar.js";
import { previewOrSave } from "./menu-confirm.js";
import {
  applyChange,
  MenuError,
  maxMealItems,
  mealNames,
} from "./menu-week.js";

export const units = [
  "g",
  "kg",
  "ml",
  "l",
  "serving",
  "piece",
  "slice",
  "bottle",
  "tsp",
  "tbsp",
  "cup",
];

const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const date = z.iso.date();
const slot = z.strictObject({ date, meal: z.enum(mealNames) });
const index = z
  .int()
  .min(0)
  .max(maxMealItems - 1);
export const menuItem = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("dish"),
    name: z.string().trim().min(1).max(160),
  }),
  z.strictObject({
    kind: z.literal("food"),
    foodId: id,
    amount: z.number().positive().max(1000000),
    unit: z.enum(units),
  }),
  z.strictObject({ kind: z.literal("savedMeal"), mealId: id }),
]);
export const updateSchema = z.strictObject({
  weekStart: date,
  expectedRevision: z.int().nonnegative(),
  changes: z
    .array(
      z.discriminatedUnion("op", [
        // Without an index, set replaces every item in the meal.
        slot.extend({
          op: z.literal("set"),
          content: menuItem,
          index: index.optional(),
        }),
        slot.extend({ op: z.literal("add"), content: menuItem }),
        slot.extend({ op: z.literal("remove"), index }),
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

const metric = { g: 1, kg: 1000, ml: 1, l: 1000 };

/** Grams (or ml) in one unit of the food, or null when it does not convert. */
function unitSize(food, unit) {
  if (unit in metric)
    return (unit === "g" || unit === "kg") === (food.per?.unit !== "ml")
      ? metric[unit]
      : null;
  const size = food.portions?.[unit];
  return typeof size === "number" && size > 0 ? size : null;
}

/** The units an amount of the food can be planned in. Matches the app. */
export function foodUnits(food) {
  const base = food.per?.unit;
  return units.filter(
    (unit) =>
      unit === base ||
      (unitSize(food, unit) !== null && unitSize(food, base) !== null),
  );
}

/** Every item planned in the days. */
export function allItems(days) {
  return Object.values(days).flatMap((day) =>
    mealNames.flatMap((meal) => day[meal] ?? []),
  );
}

/**
 * The foods and saved meals the items refer to, keyed by ID. `getAll` reads
 * document references, in a transaction or not.
 */
export async function lookup(owner, items, getAll) {
  const refs = new Map();
  for (const item of items) {
    if (item.kind === "food")
      refs.set(
        `foods/${item.foodId}`,
        owner.collection("foods").doc(item.foodId),
      );
    if (item.kind === "savedMeal")
      refs.set(
        `savedMeals/${item.mealId}`,
        owner.collection("savedMeals").doc(item.mealId),
      );
  }
  const snapshots = refs.size ? await getAll(...refs.values()) : [];
  return new Map(
    snapshots
      .filter((snapshot) => snapshot.exists)
      .map((snapshot) => [
        `${snapshot.ref.parent.id}/${snapshot.id}`,
        snapshot.data(),
      ]),
  );
}

function linked(item, found) {
  if (item.kind === "food") return found.get(`foods/${item.foodId}`);
  if (item.kind === "savedMeal") return found.get(`savedMeals/${item.mealId}`);
}

/** Rejects a new item whose food or saved meal is gone or cannot use the unit. */
export function checkItem(item, found) {
  if (item.kind === "dish") return;
  const target = linked(item, found);
  if (!target || target.archived)
    throw new HttpsError(
      "failed-precondition",
      "Choose a food or saved meal from find_menu_templates.",
    );
  if (item.kind === "food" && !foodUnits(target).includes(item.unit))
    throw new HttpsError(
      "invalid-argument",
      `Plan this food in one of: ${foodUnits(target).join(", ")}.`,
    );
}

/** Connector output: each item with its current name, or marked unavailable. */
export function describeDays(days, found) {
  return Object.fromEntries(
    Object.entries(days).map(([day, menu]) => [
      day,
      Object.fromEntries(
        mealNames.map((meal) => [
          meal,
          (menu[meal] ?? []).map((item) => {
            if (item.kind === "dish") return item;
            const target = linked(item, found);
            return target
              ? { ...item, name: target.name, nameEn: target.nameEn ?? "" }
              : { ...item, unavailable: true };
          }),
        ]),
      ),
    ]),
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

/**
 * Applies the changes to users/{uid}/weeks/{weekStart} when the week is still
 * at expectedRevision. The app writes the same document directly and raises
 * the revision too, so a stale chat read is refused rather than overwriting.
 * Without confirmToken nothing is saved: the result is the week as it would
 * be, with a token that saves exactly these changes (see menu-confirm.js).
 */
export async function updateMenu(uid, input, token) {
  const update = validateUpdate(input);
  return previewOrSave(
    uid,
    "update_week_menu",
    update,
    token,
    async (owner, transaction) => {
      const ref = owner.collection("weeks").doc(update.weekStart);
      const saved = await transaction.get(ref);
      const revision = saved.get("revision") ?? 0;
      if (revision !== update.expectedRevision)
        throw new HttpsError(
          "aborted",
          "The week changed. Read it again and review the changes.",
        );
      let days = saved.get("days") ?? {};
      const added = update.changes.flatMap((change) =>
        "content" in change ? [change.content] : [],
      );
      const found = await lookup(owner, [...added, ...allItems(days)], (...r) =>
        transaction.getAll(...r),
      );
      for (const item of added) checkItem(item, found);
      try {
        for (const change of update.changes) days = applyChange(days, change);
      } catch (error) {
        if (error instanceof MenuError)
          throw new HttpsError("failed-precondition", error.message);
        throw error;
      }
      return {
        // A preview shows the week as it would be, still at this revision.
        summary: {
          weekStart: update.weekStart,
          revision,
          days: describeDays(days, found),
        },
        save() {
          transaction.set(ref, {
            days,
            revision: revision + 1,
            updatedAt: FieldValue.serverTimestamp(),
          });
          return { revision: revision + 1 };
        },
      };
    },
  );
}
