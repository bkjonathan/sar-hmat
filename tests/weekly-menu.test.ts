import assert from "node:assert/strict";
import test from "node:test";
import { addDays, todayInZone, weekOf } from "../functions/menu-calendar.js";
import {
  applyChange,
  itemsAt,
  MenuError,
  maxMealItems,
} from "../functions/menu-week.js";
import type { MenuItem } from "../src/domain/model.ts";

test("calendar weeks follow local Monday and survive year and daylight-saving boundaries", () => {
  assert.equal(weekOf("2026-12-02"), "2026-11-30");
  assert.equal(weekOf("2027-01-03"), "2026-12-28");
  assert.equal(weekOf("2027-01-04"), "2027-01-04");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.throws(() => weekOf("2026-02-29"));
  const instant = new Date("2026-11-29T17:01:00Z");
  assert.equal(todayInZone("Asia/Bangkok", instant), "2026-11-30");
  assert.equal(todayInZone("America/New_York", instant), "2026-11-29");
  assert.equal(addDays("2026-03-08", 1), "2026-03-09");
});

const dish = (name: string): MenuItem => ({ kind: "dish", name });
const lunch = { date: "2026-12-02", meal: "lunch" };
const dinner = { date: "2026-12-03", meal: "dinner" };

test("every planned meal is a list, and a day with nothing planned is dropped", () => {
  const one = applyChange<MenuItem>(
    {},
    {
      ...lunch,
      op: "set",
      content: dish("မုန့်ဟင်းခါး"),
    },
  );
  assert.deepEqual(one, {
    "2026-12-02": {
      breakfast: [],
      lunch: [dish("မုန့်ဟင်းခါး")],
      dinner: [],
      snack: [],
    },
  });
  assert.deepEqual(applyChange(one, { ...lunch, op: "clear" }), {});
  assert.deepEqual(applyChange(one, { ...lunch, op: "remove", index: 0 }), {});
});

test("a meal holds up to four items that can be added, replaced, removed and swapped", () => {
  const [rice, curry, soup, salad] = ["ထမင်း", "ဟင်း", "ဟင်းချို", "သုပ်"].map(dish);
  const add = (content: MenuItem) => ({
    ...lunch,
    op: "add" as const,
    content,
  });
  let days: Record<string, Record<string, MenuItem[]>> = {};
  for (const item of [rice, curry, soup]) days = applyChange(days, add(item));
  assert.deepEqual(itemsAt(days, lunch.date, lunch.meal), [rice, curry, soup]);
  days = applyChange(days, { ...lunch, op: "set", index: 0, content: salad });
  days = applyChange(days, { ...lunch, op: "remove", index: 1 });
  assert.deepEqual(itemsAt(days, lunch.date, lunch.meal), [salad, soup]);
  const before = days;
  days = applyChange(days, { ...lunch, op: "swap", with: dinner });
  assert.equal(days[lunch.date], undefined);
  assert.deepEqual(itemsAt(days, dinner.date, dinner.meal), [salad, soup]);
  assert.deepEqual(itemsAt(before, lunch.date, lunch.meal), [salad, soup]);
  const full = { [lunch.date]: { lunch: [rice, curry, soup, salad] } };
  assert.equal(maxMealItems, 4);
  assert.throws(() => applyChange(full, add(rice)), MenuError);
  for (const change of [
    { ...dinner, op: "remove" as const, index: 0 },
    { ...dinner, op: "set" as const, index: 0, content: rice },
  ])
    assert.throws(() => applyChange({}, change), MenuError);
});
