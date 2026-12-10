import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { menuTools } from "./menu-mcp.js";
import {
  accountRef,
  checkItem,
  describeDays,
  foodUnits,
  updateMenu,
  validateUpdate,
} from "./weekly-menu.js";

const weekStart = "2026-11-30";
const lunch = { date: "2026-12-02", meal: "lunch" };
const dinner = { date: "2026-12-03", meal: "dinner" };
const dish = { kind: "dish", name: "မုန့်ဟင်းခါး" };
const set = { ...lunch, op: "set", content: dish };
const request = (changes, expectedRevision = 0) => ({
  weekStart,
  expectedRevision,
  changes,
});
const rice = {
  name: "ထမင်း",
  nameEn: "Rice, cooked",
  type: "ingredient",
  per: { amount: 100, unit: "g" },
  portions: { cup: 158 },
  archived: false,
};

test("updates stay within one Monday–Sunday week and use the item shapes", () => {
  validateUpdate(
    request([
      set,
      {
        ...dinner,
        op: "add",
        content: { kind: "food", foodId: "rice", amount: 1, unit: "cup" },
      },
      { ...dinner, op: "add", content: { kind: "savedMeal", mealId: "m" } },
      { ...lunch, op: "swap", with: dinner },
    ]),
  );
  for (const invalid of [
    { ...set, date: "2026-12-07" },
    { ...set, date: "2026-11-31" },
    { ...set, content: { kind: "dish", name: " " } },
    {
      ...set,
      content: { kind: "food", foodId: "rice", amount: 0, unit: "g" },
    },
    {
      ...set,
      content: { kind: "food", foodId: "rice", amount: 1, unit: "bowl" },
    },
    { ...set, content: { kind: "meal", templateId: "m" } },
    { ...lunch, op: "remove", index: 4 },
  ])
    assert.throws(() => validateUpdate(request([invalid])));
  assert.throws(() =>
    validateUpdate({ ...request([set]), weekStart: "2026-12-01" }),
  );
});

test("a planned food must exist, be active and use one of its units", () => {
  const found = new Map([
    ["foods/rice", rice],
    ["foods/old", { ...rice, archived: true }],
  ]);
  assert.deepEqual(foodUnits(rice), ["g", "kg", "cup"]);
  assert.deepEqual(
    foodUnits({ ...rice, per: { amount: 1, unit: "serving" } }),
    ["serving"],
  );
  checkItem({ kind: "food", foodId: "rice", amount: 1, unit: "cup" }, found);
  for (const [item, code] of [
    [
      { kind: "food", foodId: "rice", amount: 1, unit: "ml" },
      "invalid-argument",
    ],
    [
      { kind: "food", foodId: "old", amount: 1, unit: "g" },
      "failed-precondition",
    ],
    [{ kind: "savedMeal", mealId: "gone" }, "failed-precondition"],
  ])
    assert.throws(() => checkItem(item, found), { code });
});

test("connector output names linked items and marks missing ones", () => {
  const days = {
    "2026-12-02": {
      breakfast: [],
      lunch: [dish, { kind: "food", foodId: "rice", amount: 1, unit: "cup" }],
      dinner: [{ kind: "savedMeal", mealId: "gone" }],
      snack: [],
    },
  };
  const described = describeDays(days, new Map([["foods/rice", rice]]));
  assert.deepEqual(described["2026-12-02"].lunch, [
    dish,
    {
      kind: "food",
      foodId: "rice",
      amount: 1,
      unit: "cup",
      name: "ထမင်း",
      nameEn: "Rice, cooked",
    },
  ]);
  assert.deepEqual(described["2026-12-02"].dinner, [
    { kind: "savedMeal", mealId: "gone", unavailable: true },
  ]);
});

async function clientFor(uid, permissions, writes = true) {
  const server = menuTools({ uid, permissions }, writes);
  const client = new Client({ name: "local-client", version: "1.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  return client;
}

test("read-only grants and disabled pilot writes omit the write tool", async () => {
  for (const [permissions, writes] of [
    [["menu:read"], true],
    [["menu:read", "menu:write"], false],
  ]) {
    const client = await clientFor("alice", permissions, writes);
    try {
      assert.deepEqual(
        (await client.listTools()).tools.map((t) => t.name),
        ["get_week_menu"],
      );
    } finally {
      await client.close();
    }
  }
});

test(
  "MCP clients read and change the weeks document, and stale writes are refused",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    // Guard against ever writing fixtures to a deployed project.
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    const uid = crypto.randomUUID();
    const owner = accountRef(uid);
    await owner.set({ timeZone: "Asia/Bangkok" });
    await owner.collection("foods").doc("rice").set(rice);
    const breakfast = owner.collection("savedMeals").doc("breakfast");
    await breakfast.set({
      name: "မနက်စာ",
      nameEn: "Egg breakfast",
      items: [{ foodId: "rice", amount: 1, unit: "cup" }],
    });
    const writer = await clientFor(uid, [
      "templates:read",
      "menu:read",
      "menu:write",
    ]);
    const reader = await clientFor(uid, ["menu:read"]);
    try {
      const found = await writer.callTool({
        name: "find_menu_templates",
        arguments: { query: "egg" },
      });
      assert.deepEqual(found.structuredContent, {
        matches: [
          {
            kind: "savedMeal",
            id: "breakfast",
            name: "မနက်စာ",
            nameEn: "Egg breakfast",
          },
        ],
        more: false,
      });
      const burmese = await writer.callTool({
        name: "find_menu_templates",
        arguments: { query: "ထမင်း" },
      });
      assert.deepEqual(burmese.structuredContent.matches[0].units, [
        "g",
        "kg",
        "cup",
      ]);
      const food = { kind: "food", foodId: "rice", amount: 2, unit: "cup" };
      const first = request([
        set,
        { ...lunch, op: "add", content: food },
        {
          ...dinner,
          op: "set",
          content: { kind: "savedMeal", mealId: "breakfast" },
        },
      ]);
      const preview = await writer.callTool({
        name: "update_week_menu",
        arguments: first,
      });
      assert.equal(preview.structuredContent.status, "preview");
      assert.equal(preview.structuredContent.revision, 0);
      assert.deepEqual(
        preview.structuredContent.days["2026-12-02"].lunch[0],
        dish,
      );
      assert.equal(
        (await owner.collection("weeks").doc(weekStart).get()).exists,
        false,
      );
      const { confirmToken } = preview.structuredContent;
      const changed = await writer.callTool({
        name: "update_week_menu",
        arguments: { ...request([set]), confirmToken },
      });
      assert.match(changed.content[0].text, /^failed-precondition/);
      const saved = await writer.callTool({
        name: "update_week_menu",
        arguments: { ...first, confirmToken },
      });
      assert.equal(saved.structuredContent.status, "saved");
      assert.equal(saved.structuredContent.revision, 1);
      const reused = await writer.callTool({
        name: "update_week_menu",
        arguments: { ...request([set], 1), confirmToken },
      });
      assert.match(reused.content[0].text, /^failed-precondition/);
      const stored = (
        await owner.collection("weeks").doc(weekStart).get()
      ).data();
      assert.deepEqual(stored.days["2026-12-02"], {
        breakfast: [],
        lunch: [dish, food],
        dinner: [],
        snack: [],
      });
      assert.deepEqual(stored.days["2026-12-03"].dinner, [
        { kind: "savedMeal", mealId: "breakfast" },
      ]);
      // A retry of the same request is stale, so it cannot apply twice.
      const retry = await writer.callTool({
        name: "update_week_menu",
        arguments: first,
      });
      assert.equal(retry.isError, true);
      assert.match(retry.content[0].text, /^aborted/);
      const competing = [
        request([{ ...lunch, op: "swap", with: dinner }], 1),
        request([{ ...dinner, op: "clear" }], 1),
      ];
      const tokens = await Promise.all(
        competing.map(async (update) => {
          const preview = await updateMenu(uid, update);
          return preview.confirmToken;
        }),
      );
      const attempts = await Promise.allSettled(
        competing.map((update, at) => updateMenu(uid, update, tokens[at])),
      );
      assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(
        attempts.find((r) => r.status === "rejected").reason.code,
        "aborted",
      );
      await breakfast.delete();
      const read = await reader.callTool({
        name: "get_week_menu",
        arguments: { weekStart },
      });
      assert.equal(read.structuredContent.revision, 2);
      assert.equal(read.structuredContent.timeZone, "Asia/Bangkok");
      const planned = Object.values(read.structuredContent.days).flatMap(
        (day) => Object.values(day).flat(),
      );
      assert.ok(planned.some((item) => item.name === "ထမင်း"));
      assert.ok(
        planned
          .filter((item) => item.kind === "savedMeal")
          .every((item) => item.unavailable),
      );
      await assert.rejects(
        updateMenu(
          uid,
          request(
            [
              {
                ...lunch,
                op: "set",
                content: { kind: "savedMeal", mealId: "breakfast" },
              },
            ],
            2,
          ),
        ),
        { code: "failed-precondition" },
      );
    } finally {
      await reader.close();
      await writer.close();
    }
  },
);
