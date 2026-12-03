import assert from "node:assert/strict";
import test from "node:test";
import { addDays, todayInZone, weekOf } from "../functions/menu-calendar.js";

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
