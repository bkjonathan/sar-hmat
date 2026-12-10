import assert from "node:assert/strict";
import { test } from "node:test";
import { diaryCsv, type RecordRow } from "../src/data/account-export.ts";

const entry = (id: string, value: Record<string, unknown>): RecordRow => ({
  section: "logs",
  id,
  value: {
    meal: "lunch",
    name: "ထမင်း",
    amount: 1,
    unit: "serving",
    nutrients: {
      kcal: 205.25,
      protein: 4.25,
      carbs: 44.5,
      fat: 0.44,
      fiber: null,
    },
    ...value,
  },
});

test("the CSV is a readable diary that Excel opens as UTF-8", () => {
  const csv = diaryCsv([
    { section: "foods", id: "f", value: { name: "ignored" } },
    entry("b", { date: "2026-12-10", meal: "dinner" }),
    entry("a", { date: "2026-12-10", meal: "breakfast", name: "=SUM(A1)" }),
    entry("c", { date: "2026-12-09" }),
  ]);
  assert.ok(csv.startsWith("﻿"));
  const lines = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(
    lines[0],
    '"date","meal","food_name","amount","unit","kcal","protein_g","carbs_g","fat_g","fiber_g"',
  );
  assert.equal(lines.length, 4);
  assert.equal(
    lines[1],
    '"2026-12-09","lunch","ထမင်း","1","serving","205.3","4.3","44.5","0.4",""',
  );
  // Oldest day first, meals in diary order, formulas made harmless.
  assert.match(lines[2], /^"2026-12-10","breakfast","'=SUM\(A1\)"/);
  assert.match(lines[3], /^"2026-12-10","dinner"/);
});
