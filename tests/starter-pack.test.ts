import assert from "node:assert/strict";
import { test } from "node:test";
import type { Food } from "../src/domain/model.ts";
import {
  gramsFor,
  nutrientsFor,
  recipeValues,
  unitsFor,
} from "../src/domain/nutrition.ts";
import { starterFoods, starterMeals } from "../src/domain/starter-pack.ts";

const byId = (id: string) => {
  const food = starterFoods.find((item) => item.id === id);
  assert.ok(food, id);
  return food;
};

test("an ingredient converts grams, kilograms and its own portions", () => {
  const egg = byId("starter-egg-boiled");
  assert.deepEqual(unitsFor(egg), ["g", "kg", "piece"]);
  assert.equal(gramsFor(egg, 2, "piece"), 100);
  assert.equal(nutrientsFor(egg, 2, "piece")?.kcal, 155);
  assert.equal(nutrientsFor(egg, 0.1, "kg")?.protein, 12.58);
  assert.equal(nutrientsFor(egg, 1, "cup"), null);
  assert.equal(gramsFor(egg, 1, "ml"), null);
});

test("unknown nutrients stay unknown and zero stays zero", () => {
  const food: Food = {
    ...byId("starter-tofu"),
    nutrients: { kcal: 100, protein: 0, carbs: null, fat: null, fiber: null },
  };
  assert.deepEqual(nutrientsFor(food, 50, "g"), {
    kcal: 50,
    protein: 0,
    carbs: null,
    fat: null,
    fiber: null,
  });
  const recipe = recipeValues(
    [
      { foodId: food.id, grams: 100 },
      { foodId: "starter-onion", grams: 100 },
    ],
    [food, byId("starter-onion")],
    { servings: 2 },
  );
  assert.equal(recipe.nutrients.kcal, 140);
  assert.equal(recipe.nutrients.carbs, null);
  assert.deepEqual(recipe.per, { amount: 2, unit: "serving" });
});

test("a recipe with a cooked weight and servings converts both ways", () => {
  const values = recipeValues(
    [{ foodId: "starter-rice-cooked", grams: 300 }],
    starterFoods,
    { grams: 300, servings: 2 },
  );
  const food: Food = { ...byId("starter-fried-rice"), ...values };
  assert.equal(nutrientsFor(food, 1, "serving")?.kcal, 195);
  assert.equal(nutrientsFor(food, 150, "g")?.kcal, 195);
  assert.equal(recipeValues([], starterFoods).per.amount, 0);
});

test("the starter pack is complete and self-contained", () => {
  const ids = [...starterFoods, ...starterMeals].map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^starter-[a-z-]+$/.test(id)));
  for (const food of starterFoods) {
    for (const value of Object.values(food.nutrients))
      assert.ok(typeof value === "number" && value >= 0, food.id);
    for (const part of food.ingredients ?? []) byId(part.foodId);
  }
  for (const meal of starterMeals)
    for (const item of meal.items)
      assert.ok(
        nutrientsFor(byId(item.foodId), item.amount, item.unit),
        `${meal.id} ${item.foodId}`,
      );
  const curry = byId("starter-chicken-curry");
  assert.equal(curry.type, "recipe");
  assert.deepEqual(curry.per, { amount: 4, unit: "serving" });
  // 500 g chicken, 200 g onion, 150 g tomato, 300 g potato, 40 g oil.
  assert.equal(curry.nutrients.kcal, 600 + 80 + 27 + 258 + 353.6);
});
