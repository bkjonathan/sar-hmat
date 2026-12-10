import assert from "node:assert/strict";
import { test } from "node:test";
import {
  amountLimit,
  displayNumber,
  goalLimits,
  macroMismatch,
  parseAmount,
  sumNutrients,
} from "../src/domain/nutrition.ts";

test("totals keep full precision and round only for display", () => {
  const total = sumNutrients([
    { kcal: 150, protein: 6, carbs: 28, fat: 1, fiber: 1.5 },
    { kcal: 47.5, protein: 2, carbs: 0, fat: 5.4, fiber: 0 },
    { kcal: 16, protein: 0, carbs: 4, fat: 0, fiber: 0 },
  ]);
  assert.equal(total.kcal, 213.5);
  assert.equal(displayNumber(total.kcal), "214");
  assert.equal(displayNumber(null), "—");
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

test("one entry holds at most 100 kg or 1,000 of a household unit", () => {
  assert.equal(amountLimit("g"), 100_000);
  assert.equal(amountLimit("ml"), 100_000);
  assert.equal(amountLimit("kg"), 100);
  assert.equal(amountLimit("l"), 100);
  for (const unit of ["serving", "piece", "slice", "cup"] as const)
    assert.equal(amountLimit(unit), 1000);
  assert.deepEqual(goalLimits, { protein: 500, kcal: 10_000 });
});

test("declared kcal that disagree with the macros are flagged", () => {
  const food = { kcal: 200, protein: 50, carbs: 20, fat: 5, fiber: null };
  assert.equal(macroMismatch(food), 325);
  // Within 20% or 50 kcal is fine, and so is anything unknown.
  assert.equal(macroMismatch({ ...food, kcal: 300 }), null);
  assert.equal(
    macroMismatch({ ...food, kcal: 30, protein: 1, carbs: 2, fat: 0 }),
    null,
  );
  assert.equal(macroMismatch({ ...food, fat: null }), null);
});
