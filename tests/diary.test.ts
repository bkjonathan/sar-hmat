import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dayTotals,
  defaultPortion,
  logFor,
  matches,
  recentFoodIds,
  savedMealLogs,
} from "../src/domain/diary.ts";
import type { Log } from "../src/domain/model.ts";
import { starterFoods, starterMeals } from "../src/domain/starter-pack.ts";

const food = (id: string) => {
  const found = starterFoods.find((item) => item.id === `starter-${id}`);
  assert.ok(found, id);
  return found;
};

test("a log keeps a snapshot of the name, grams and nutrients", () => {
  const log = logFor(food("egg-boiled"), 2, "piece", "2026-12-06", "breakfast");
  assert.ok(log);
  assert.equal(log.name, "ကြက်ဥပြုတ်");
  assert.equal(log.grams, 100);
  assert.equal(log.nutrients.kcal, 155);
  assert.equal(log.createdAt, undefined);
  assert.equal(
    logFor(food("egg-boiled"), 1, "cup", "2026-12-06", "breakfast"),
    null,
  );
});

test("editing a log keeps its id, creation time and saved meal", () => {
  const previous = {
    ...(logFor(food("banana"), 1, "piece", "2026-12-06", "snack") as Log),
    savedMealId: "m",
    createdAt: 5,
  };
  const edited = logFor(
    food("banana"),
    2,
    "piece",
    "2026-12-06",
    "lunch",
    previous,
  );
  assert.equal(edited?.id, previous.id);
  assert.equal(edited?.createdAt, 5);
  assert.equal(edited?.savedMealId, "m");
  assert.equal(edited?.meal, "lunch");
});

test("a saved meal logs each item and skips foods that are gone", () => {
  const meal = starterMeals[0];
  const logs = savedMealLogs(meal, starterFoods, "2026-12-06", "breakfast");
  assert.equal(logs.length, meal.items.length);
  assert.ok(logs.every((log) => log.savedMealId === meal.id));
  const partial = savedMealLogs(
    meal,
    starterFoods.filter((item) => item.id !== meal.items[0].foodId),
    "2026-12-06",
    "breakfast",
  );
  assert.equal(partial.length, meal.items.length - 1);
});

test("day totals count known values and flag unknown ones", () => {
  const unknown = {
    kcal: null,
    protein: 2,
    carbs: null,
    fat: null,
    fiber: null,
  };
  const known = { kcal: 100, protein: 10, carbs: 0, fat: 0, fiber: 0 };
  assert.deepEqual(dayTotals([{ nutrients: known }]), {
    kcal: 100,
    protein: 10,
    unknown: false,
  });
  assert.deepEqual(dayTotals([{ nutrients: known }, { nutrients: unknown }]), {
    kcal: 100,
    protein: 12,
    unknown: true,
  });
});

test("recent foods are newest first without repeats", () => {
  const at = (foodId: string, updatedAt: number) =>
    ({ foodId, updatedAt }) as Log;
  assert.deepEqual(
    recentFoodIds([at("a", 1), at("b", 3), at("a", 5), at("c", 2)]),
    ["a", "b", "c"],
  );
});

test("a new entry starts at one household portion when there is one", () => {
  assert.deepEqual(defaultPortion(food("egg-boiled")), {
    amount: 1,
    unit: "piece",
  });
  assert.deepEqual(defaultPortion(food("mohinga")), {
    amount: 1,
    unit: "serving",
  });
  assert.deepEqual(defaultPortion(food("chicken-breast-raw")), {
    amount: 100,
    unit: "g",
  });
});

test("search matches every word in either name", () => {
  assert.ok(matches("rice cook", "ထမင်းဖြူ", "Cooked white rice"));
  assert.ok(matches("ထမင်း", "ထမင်းဖြူ", "Cooked white rice"));
  assert.ok(!matches("rice fish", "ထမင်းဖြူ", "Cooked white rice"));
  assert.ok(matches("", "anything"));
});
