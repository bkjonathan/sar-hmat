import assert from "node:assert/strict";
import { test } from "node:test";
import { starterFoods } from "../src/domain/catalogue.ts";
import { currentFoods, entryFor, goalOn } from "../src/domain/journal.ts";
import { displayNumber, type Food } from "../src/domain/nutrition.ts";

test("the rice fixture preserves captured portions through edits and resets", () => {
  const base: Food = {
    ...starterFoods[0],
    portions: { cup: { amount: 160, unit: "g" } },
  };
  const next: Food = {
    ...base,
    revision: "personal",
    portions: { cup: { amount: 180, unit: "g" } },
  };
  const day = "2026-12-01";
  const original = entryFor(day, "lunch", base, { amount: 1, unit: "cup" });
  assert.ok(original);
  assert.equal(original.calculation.nutrients.kcal, 208);
  const updated = entryFor(day, "lunch", next, { amount: 1, unit: "cup" });
  assert.ok(updated);
  assert.equal(updated.calculation.nutrients.kcal, 234);
  assert.equal(
    entryFor(day, "dinner", original.food, { amount: 2, unit: "cup" }, original)
      ?.calculation.nutrients.kcal,
    416,
  );
  assert.equal(displayNumber(original.calculation.nutrients.kcal, 2), "208.00");
  assert.equal(original.calculation.nutrients.kcal, 208);
  assert.equal(currentFoods([next])[0]?.portions.cup?.amount, 180);
  assert.equal(currentFoods([])[0]?.portions.cup?.amount, 158);
});

test("dated targets apply forward, with no goal before the first one", () => {
  const goals = [
    { id: "2026-12-03", protein: 140, kcal: null },
    { id: "2026-12-01", protein: 120, kcal: 2000 },
  ];
  assert.equal(goalOn(goals, "2026-11-30").protein, null);
  assert.equal(goalOn(goals, "2026-12-02").kcal, 2000);
  assert.deepEqual(goalOn(goals, "2026-12-04"), goals[0]);
});
