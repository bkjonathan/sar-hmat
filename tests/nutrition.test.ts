import assert from "node:assert/strict";
import { test } from "node:test";
import {
  displayNumber,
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
