import assert from "node:assert/strict";
import { test } from "node:test";
import { starterFoods } from "../src/domain/catalogue.ts";
import {
  type DiaryEntry,
  entryFor,
  previousMeal,
  repeatedEntries,
} from "../src/domain/journal.ts";
import type { Food } from "../src/domain/nutrition.ts";

const rice: Food = {
  ...starterFoods[0],
  portions: { cup: { amount: 160, unit: "g" } },
};

function logged(date: string, meal: DiaryEntry["meal"], amount: number) {
  const entry = entryFor(date, meal, rice, { amount, unit: "cup" });
  assert.ok(entry);
  return entry;
}

test("the latest earlier day with the same meal is the repeat source", () => {
  const entries = [
    logged("2026-12-01", "breakfast", 1),
    logged("2026-12-03", "breakfast", 2),
    logged("2026-12-03", "lunch", 1),
    logged("2026-12-05", "breakfast", 3),
  ];
  const source = previousMeal(entries, "2026-12-05", "breakfast");
  assert.equal(source?.date, "2026-12-03");
  assert.deepEqual(
    source?.entries.map((item) => item.calculation.portion.amount),
    [2],
  );
  assert.equal(previousMeal(entries, "2026-12-01", "breakfast"), null);
  assert.equal(previousMeal(entries, "2026-12-05", "dinner"), null);
});

test("repeated entries get new IDs, the target day and current food values", () => {
  const original = { ...logged("2026-12-03", "lunch", 1), savedMealId: "set" };
  const bigger: Food = {
    ...rice,
    revision: "personal",
    portions: { cup: { amount: 180, unit: "g" } },
  };
  const [copy] = repeatedEntries([original], "2026-12-04", "dinner", [bigger]);
  assert.ok(copy);
  assert.notEqual(copy.id, original.id);
  assert.equal(copy.date, "2026-12-04");
  assert.equal(copy.meal, "dinner");
  assert.equal(copy.savedMealId, "set");
  assert.equal(original.calculation.nutrients.kcal, 208);
  assert.equal(copy.calculation.nutrients.kcal, 234);
});

test("a food that is gone keeps the values it was logged with, in order", () => {
  const first = logged("2026-12-03", "lunch", 1);
  const second = logged("2026-12-03", "lunch", 2);
  const copies = repeatedEntries([first, second], "2026-12-04", "lunch", []);
  assert.deepEqual(
    copies.map((item) => item.calculation.nutrients.kcal),
    [208, 416],
  );
  assert.ok(copies[0].createdAt < copies[1].createdAt);
});
