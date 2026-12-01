import assert from "node:assert/strict";
import { test } from "node:test";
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
