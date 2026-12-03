import assert from "node:assert/strict";
import { test } from "node:test";
import { recipeNutrition } from "../functions/recipe-nutrition.js";
import { usdaResults } from "../functions/usda.js";
import { starterFoods } from "../src/domain/catalogue.ts";
import { currentFoods, entryFor } from "../src/domain/journal.ts";
import { calculate, type Food } from "../src/domain/nutrition.ts";
import {
  type PlanItem,
  recipeBasis,
  resolvePlan,
} from "../src/domain/plans.ts";

test("weight and equal-portion recipes use the same nutrition engine", () => {
  const base: Food = {
    ...starterFoods[0],
    nutrients: { kcal: 900, protein: 60 },
  };
  const items: PlanItem[] = [
    { foodId: base.id, portion: { amount: 100, unit: "g" } },
  ];
  const metadata = { name: "စမ်းချက်", id: "recipe1", revision: "v1" };
  const weight = recipeBasis(
    items,
    [base],
    { method: "weight", amount: 600 },
    metadata,
  );
  const servings = recipeBasis(
    items,
    [base],
    { method: "servings", amount: 4 },
    metadata,
  );
  assert.ok(weight);
  assert.ok(servings);
  assert.deepEqual(calculate(weight, { amount: 150, unit: "g" })?.nutrients, {
    kcal: 225,
    protein: 15,
    carbs: null,
    fat: null,
    fiber: null,
  });
  assert.deepEqual(
    calculate(servings, { amount: 1, unit: "serving" })?.nutrients,
    { kcal: 225, protein: 15, carbs: null, fat: null, fiber: null },
  );
  assert.equal(
    recipeBasis(items, [base], { method: "weight", amount: 0 }, metadata),
    null,
  );
});

test("saved meals resolve current label values and identify unavailable foods", () => {
  const base = starterFoods[0];
  const items: PlanItem[] = [
    { foodId: base.id, portion: { amount: 100, unit: "g" } },
  ];
  assert.equal(resolvePlan(items, [base])[0]?.calculation?.nutrients.kcal, 130);
  assert.equal(
    resolvePlan(items, [{ ...base, nutrients: { kcal: 140, protein: 3 } }])[0]
      ?.calculation?.nutrients.kcal,
    140,
  );
  assert.equal(resolvePlan(items, [])[0]?.calculation, null);
});

test("ingredient contributions sum before scaling the finished batch to 100 g", () => {
  const rows = [
    { name: "Chicken", grams: 600, kcalPer100g: 150, proteinPer100g: 22 },
    { name: "Retained oil", grams: 20, kcalPer100g: 900, proteinPer100g: 0 },
    { name: "Sauce", grams: 20, kcalPer100g: 60, proteinPer100g: 4 },
  ];
  const result = recipeNutrition(rows, 750);
  assert.deepEqual(result.batch, {
    kcal: 1092,
    protein: 132.8,
    carbs: null,
    fat: null,
    fiber: null,
  });
  assert.equal(result.kcal, 145.6);
  assert.equal(result.ingredients[1].nutrients.kcal, 180);
  assert.equal(
    recipeNutrition([...rows, { ...rows[2], proteinPer100g: null }], 750)
      .protein,
    null,
  );
});

test("USDA nutrition preserves reported units, missing nutrients and known zero", () => {
  const rows = usdaResults([
    {
      fdcId: 1,
      description: "Test",
      foodNutrients: [
        { nutrientId: 1008, unitName: "kJ", value: 100 },
        { nutrientId: 2048, unitName: "KCAL", value: 24 },
        { nutrientId: 1003, unitName: "g", value: 0 },
      ],
    },
    {
      fdcId: 2,
      description: "Unknown energy",
      foodNutrients: [{ nutrientId: 1003, unitName: "g", value: 3 }],
    },
  ]);
  assert.equal(rows[0].kcal, 24);
  assert.equal(rows[0].protein, 0);
  assert.equal(rows[1].kcal, null);
});

test("recipes recalculate from current ingredients while logged meals keep their original nutrients", () => {
  const source = starterFoods[0];
  const items: PlanItem[] = [
    {
      foodId: source.id,
      catalog: "starter",
      foodRevision: source.revision,
      portion: { amount: 300, unit: "g" },
    },
  ];
  const metadata = { id: "rice-bowl", name: "Rice bowl", revision: "r1" };
  const yieldInfo = { method: "servings" as const, amount: 3 };
  const food = recipeBasis(items, [source], yieldInfo, metadata);
  assert.ok(food);
  const recipe = { ...metadata, food, items, yield: yieldInfo };
  const entry = entryFor("2026-12-01", "dinner", food, {
    amount: 1,
    unit: "serving",
  });
  const edited = {
    ...source,
    revision: "edited",
    nutrients: { ...source.nutrients, kcal: 150 },
  };
  const latest = currentFoods([edited], [recipe]).find(
    (item) => item.id === recipe.id,
  );
  assert.equal(latest?.nutrients.kcal, 450);
  assert.equal(entry?.calculation.nutrients.kcal, 130);
  assert.equal(entry?.calculation.nutrients.carbs, 28.17);
  const oldMeal = [
    { foodId: recipe.id, portion: { amount: 1, unit: "piece" as const } },
  ];
  assert.equal(
    resolvePlan(oldMeal, latest ? [latest] : [])[0].calculation?.nutrients.kcal,
    150,
  );
  const removed = currentFoods([{ ...edited, archived: true }], [recipe]).find(
    (item) => item.id === recipe.id,
  );
  assert.equal(removed?.nutrients.kcal, null);
});
