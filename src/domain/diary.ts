// Logging food into the diary and adding up a day.
import { addDays } from "./dates.ts";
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

/** The most recent earlier day, within the logs, that has this meal logged. */
export function previousMeal(
  logs: readonly Log[],
  date: string,
  meal: Meal,
): { date: string; logs: Log[] } | null {
  let latest = "";
  for (const log of logs)
    if (log.meal === meal && log.date < date && log.date > latest)
      latest = log.date;
  if (!latest) return null;
  return {
    date: latest,
    logs: logs
      .filter((log) => log.date === latest && log.meal === meal)
      .sort(byCreation),
  };
}

/** New entries on this date that copy earlier ones. */
export function repeatLogs(source: readonly Log[], date: string): Log[] {
  return source.map(({ createdAt: _created, updatedAt: _updated, ...log }) => ({
    ...log,
    id: crypto.randomUUID(),
    date,
  }));
}

export type TrendMetric = "protein" | "kcal";

/**
 * Daily protein and kcal for the `length` days ending on `end`, their
 * averages over logged days with a complete value, and how many days in a
 * row up to `end` met the protein goal.
 */
export function trends(
  logs: readonly Log[],
  goals: { protein: number | null; kcal: number | null },
  end: string,
  length: 7 | 30,
) {
  const byDate = new Map<string, Record<TrendMetric, number | null>>();
  for (const log of logs) {
    const totals = byDate.get(log.date) ?? { protein: 0, kcal: 0 };
    for (const metric of ["protein", "kcal"] as const) {
      const amount = log.nutrients[metric];
      const sum = totals[metric];
      totals[metric] = sum === null || amount === null ? null : sum + amount;
    }
    byDate.set(log.date, totals);
  }
  const days = Array.from({ length }, (_, index) => {
    const date = addDays(end, index - length + 1);
    const totals = byDate.get(date);
    return {
      date,
      logged: !!totals,
      protein: totals?.protein ?? null,
      kcal: totals?.kcal ?? null,
    };
  });
  function average(metric: TrendMetric) {
    const known = days.flatMap((day) =>
      day[metric] === null ? [] : [day[metric]],
    );
    return known.length
      ? known.reduce((sum, value) => sum + value, 0) / known.length
      : null;
  }
  let streak = 0;
  for (const day of days)
    streak =
      day.protein !== null &&
      goals.protein !== null &&
      day.protein >= goals.protein
        ? streak + 1
        : 0;
  return { days, protein: average("protein"), kcal: average("kcal"), streak };
}
