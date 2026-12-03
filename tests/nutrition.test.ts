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

test("history averages complete days independently and counts the protein streak against dated goals", async () => {
  const { historySummary } = await import("../src/domain/history.ts");
  const { entryFor } = await import("../src/domain/journal.ts");
  const entry = entryFor("2026-12-01", "lunch", starterFoods[0], {
    amount: 100,
    unit: "g",
  });
  assert.ok(entry);
  const rows = [
    { date: "2026-11-29", protein: 0, kcal: null },
    { date: "2026-11-30", protein: 130, kcal: 800 },
    { date: "2026-12-01", protein: 150, kcal: null },
    { date: "2026-12-01", protein: 5, kcal: 900 },
    { date: "2026-11-23", protein: 200, kcal: 1400 },
  ].map(({ date, protein, kcal }) => ({
    ...entry,
    date,
    calculation: { ...entry.calculation, nutrients: { protein, kcal } },
  }));
  const goals = [
    { id: "2026-12-01", protein: 155, kcal: 1500 },
    { id: "2026-11-01", protein: 130, kcal: null },
  ];
  // Without any saved goal there is nothing to meet, so no streak.
  assert.equal(historySummary(rows, [], "2026-12-01", 7).streak, 0);
  const week = historySummary(rows, goals, "2026-12-01", 7);
  assert.equal(week.kcal, 800);
  assert.equal(week.protein, 95);
  assert.equal(week.streak, 2);
  assert.equal(week.days[0].date, "2026-11-25");
  assert.equal(historySummary(rows, goals, "2026-12-02", 30).streak, 0);
  assert.equal(historySummary(rows, goals, "2026-12-02", 30).kcal, 1100);
});
