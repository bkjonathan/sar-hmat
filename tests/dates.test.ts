import assert from "node:assert/strict";
import { test } from "node:test";
import { isCalendarDate, routeDate } from "../src/domain/dates.ts";

test("only real calendar dates pass", () => {
  assert.equal(isCalendarDate("2026-12-10"), true);
  assert.equal(isCalendarDate("2028-02-29"), true);
  for (const value of [
    "2026-02-31",
    "2026-13-01",
    "2026-00-10",
    "2027-02-29",
    "hello",
    "",
    "2026-1-01",
    undefined,
  ])
    assert.equal(isCalendarDate(value), false, String(value));
});

test("a history link lands on a real day no later than today", () => {
  const today = "2026-12-10";
  assert.equal(routeDate(undefined, today), undefined);
  assert.equal(routeDate("", today), undefined);
  assert.equal(routeDate("2026-12-01", today), "2026-12-01");
  assert.equal(routeDate(today, today), today);
  for (const value of ["2026-02-31", "hello", "2026-13-01"])
    assert.equal(routeDate(value, today), today, value);
  assert.equal(routeDate("2027-05-01", today), today);
  assert.equal(routeDate("2026-12-11", today), today);
});
