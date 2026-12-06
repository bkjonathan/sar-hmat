import assert from "node:assert/strict";
import { test } from "node:test";
import { recipeNutrition } from "../functions/recipe-nutrition.js";
import { usdaResults } from "../functions/usda.js";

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
