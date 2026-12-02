import assert from "node:assert/strict";
import { test } from "node:test";
import { recipeNutrition } from "../functions/recipe-nutrition.js";
import { usdaResults } from "../functions/usda.js";
import { starterFoods } from "../src/domain/catalogue.ts";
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
  });
  assert.deepEqual(
    calculate(servings, { amount: 1, unit: "piece" })?.nutrients,
    { kcal: 225, protein: 15 },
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
  assert.deepEqual(result.batch, { kcal: 1092, protein: 132.8 });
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
