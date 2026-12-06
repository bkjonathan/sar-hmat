import assert from "node:assert/strict";
import { test } from "node:test";
import { searchFoods, starterFoods } from "../src/domain/catalogue.ts";
import {
  calculate,
  displayNumber,
  type Food,
  parseAmount,
  totalNutrients,
} from "../src/domain/nutrition.ts";

const rice = starterFoods[0];

test("breakfast fixture keeps full precision and rounds only for display", () => {
  const bread: Food = {
    ...rice,
    reference: { amount: 1, unit: "slice" },
    nutrients: { kcal: 75, protein: 3 },
  };
  const butter: Food = {
    ...rice,
    reference: { amount: 16, unit: "g" },
    nutrients: { kcal: 95, protein: 4 },
  };
  const sugar: Food = {
    ...rice,
    reference: { amount: 4, unit: "g" },
    nutrients: { kcal: 16, protein: 0 },
  };
  const items = [
    calculate(bread, { amount: 2, unit: "slice" }),
    calculate(butter, { amount: 8, unit: "g" }),
    calculate(sugar, { amount: 4, unit: "g" }),
  ];
  const totals = totalNutrients(
    items.map((item) => {
      assert.ok(item);
      return item.nutrients;
    }),
  );
  assert.deepEqual(totals, {
    kcal: 213.5,
    protein: 8,
    unknownKcal: 0,
    unknownProtein: 0,
  });
  assert.equal(displayNumber(totals.kcal), "214");
  assert.equal(130 - totals.protein, 122);
});

test("parses Burmese digits, fractions and rejects invalid values", () => {
  for (const sample of ["၀.၅", "½", "၁/၂", "0.5"])
    assert.equal(parseAmount(sample), 0.5);
  assert.equal(parseAmount("၂½"), 2.5);
  for (const sample of [
    "-",
    "-3",
    "0",
    "1/0",
    "1e5",
    "Infinity",
    "2,3",
    "hello",
  ])
    assert.equal(parseAmount(sample), null);
  assert.equal(parseAmount("၀", true), 0);
});

test("uses declared portions and keeps zero distinct from unknown", () => {
  const drink: Food = {
    ...rice,
    reference: { amount: 1, unit: "bottle" },
    nutrients: { kcal: 160, protein: 28 },
    portions: { bottle: { amount: 350, unit: "ml" } },
  };
  assert.deepEqual(
    calculate(drink, { amount: 0.5, unit: "bottle" })?.nutrients,
    { kcal: 80, protein: 14 },
  );
  assert.deepEqual(calculate(drink, { amount: 0.175, unit: "l" })?.nutrients, {
    kcal: 80,
    protein: 14,
  });
  assert.equal(calculate(drink, { amount: 175, unit: "g" }), null);
  const unknown: Food = { ...rice, nutrients: { kcal: null, protein: 0 } };
  assert.deepEqual(calculate(unknown, { amount: 0.1, unit: "kg" })?.nutrients, {
    kcal: null,
    protein: 0,
  });
  assert.equal(
    calculate(
      { ...rice, reference: { amount: 0, unit: "g" } },
      { amount: 100, unit: "g" },
    ),
    null,
  );
});

test("the catalogue has provenance and matches Burmese and English searches", () => {
  assert.equal(searchFoods(starterFoods, "မြေပဲထောပတ်")[0]?.id, "peanut-butter");
  assert.equal(
    searchFoods(starterFoods, "peanut butter")[0]?.id,
    "peanut-butter",
  );
  assert.deepEqual(
    searchFoods(starterFoods, "chicken").map((food) => food.preparation),
    ["cooked", "raw"],
  );
  assert.ok(starterFoods.every((food) => food.source.url && food.revision));
});
