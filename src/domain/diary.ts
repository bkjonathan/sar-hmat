// Logging food into the diary and adding up a day.
import type { Food, Log, Meal, Nutrients, SavedMeal } from "./model.ts";
import {
  gramsFor,
  householdUnits,
  nutrientsFor,
  type Unit,
} from "./nutrition.ts";

/** A diary entry for an amount of a food, or null when the unit cannot convert. */
export function logFor(
  food: Food,
  amount: number,
  unit: Unit,
  date: string,
  meal: Meal,
  previous?: Log,
): Log | null {
  const nutrients = nutrientsFor(food, amount, unit);
  if (!nutrients) return null;
  return {
    id: previous?.id ?? crypto.randomUUID(),
    date,
    meal,
    foodId: food.id,
    name: food.name,
    amount,
    unit,
    grams: gramsFor(food, amount, unit),
    nutrients,
    ...(previous?.savedMealId && { savedMealId: previous.savedMealId }),
    ...(previous?.createdAt !== undefined && {
      createdAt: previous.createdAt,
    }),
  };
}

/** One entry per item of a saved meal. Items whose food is gone are skipped. */
export function savedMealLogs(
  saved: SavedMeal,
  foods: readonly Food[],
  date: string,
  meal: Meal,
): Log[] {
  return saved.items.flatMap((item) => {
    const food = foods.find((candidate) => candidate.id === item.foodId);
    const log = food && logFor(food, item.amount, item.unit, date, meal);
    return log ? [{ ...log, savedMealId: saved.id }] : [];
  });
}

/** Known kcal and protein in the logs, and whether any value was unknown. */
export function dayTotals(logs: readonly { nutrients: Nutrients }[]) {
  let kcal = 0;
  let protein = 0;
  let unknown = false;
  for (const { nutrients } of logs) {
    kcal += nutrients.kcal ?? 0;
    protein += nutrients.protein ?? 0;
    if (nutrients.kcal === null || nutrients.protein === null) unknown = true;
  }
  return { kcal, protein, unknown };
}

/** Food IDs from the logs, most recently logged first. */
export function recentFoodIds(logs: readonly Log[]): string[] {
  const sorted = [...logs].sort(
    (left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0),
  );
  return [
    ...new Set(sorted.flatMap((log) => (log.foodId ? [log.foodId] : []))),
  ];
}

export const byCreation = (left: Log, right: Log) =>
  (left.createdAt ?? Number.MAX_SAFE_INTEGER) -
    (right.createdAt ?? Number.MAX_SAFE_INTEGER) ||
  left.id.localeCompare(right.id);

function normalize(value: string): string {
  return value.normalize("NFC").toLowerCase().replace(/[​-‍]/g, "");
}

/** Whether every word of the query appears in one of the names. */
export function matches(query: string, ...names: string[]): boolean {
  const text = normalize(names.join(" "));
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => text.includes(term));
}

/** The amount a new entry of this food starts with. */
export function defaultPortion(food: Food): { amount: number; unit: Unit } {
  if (food.per.unit === "serving" || food.per.unit === "piece")
    return { amount: 1, unit: food.per.unit };
  const household = householdUnits.find((unit) => food.portions[unit]);
  return household
    ? { amount: 1, unit: household }
    : { amount: food.per.amount, unit: food.per.unit };
}
