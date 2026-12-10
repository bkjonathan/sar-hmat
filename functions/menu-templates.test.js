import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { menuTools } from "./menu-mcp.js";
import {
  createRecipe,
  recipeSchema,
  recipeValues,
  savedMealSchema,
} from "./menu-templates.js";
import { accountRef } from "./weekly-menu.js";

const n = (kcal, protein, carbs, fat, fiber) => ({
  kcal,
  protein,
  carbs,
  fat,
  fiber,
});
const rice = {
  name: "ထမင်း",
  nameEn: "Rice, cooked",
  type: "ingredient",
  per: { amount: 100, unit: "g" },
  nutrients: n(130, 2.7, 28, 0.3, 0.4),
  portions: { cup: 158 },
  archived: false,
};
const oil = {
  name: "ဆီ",
  nameEn: "Peanut oil",
  type: "ingredient",
  per: { amount: 100, unit: "ml" },
  nutrients: n(820, 0, 0, 92, 0),
  portions: { tbsp: 15 },
  archived: false,
};

test("recipe values follow the app's basis rules", () => {
  const rows = [
    { grams: 316, nutrients: n(410.8, 8.532, 88.48, 0.948, 1.264) },
    { grams: 15, nutrients: n(123, 0, 0, 13.8, null) },
  ];
  assert.deepEqual(recipeValues(rows, {}), {
    per: { amount: 331, unit: "g" },
    nutrients: n(533.8, 8.532, 88.48, 14.748, null),
    portions: {},
  });
  assert.deepEqual(recipeValues(rows, { grams: 300, servings: 2 }).portions, {
    serving: 150,
  });
  assert.deepEqual(recipeValues(rows, { servings: 2 }).per, {
    amount: 2,
    unit: "serving",
  });
});

test("recipe and saved meal input is checked", () => {
  const part = { foodId: "rice", amount: 1, unit: "cup" };
  assert.equal(
    recipeSchema.parse({ name: " ထမင်းကြော် ", ingredients: [part] }).name,
    "ထမင်းကြော်",
  );
  for (const invalid of [
    { name: "", ingredients: [part] },
    { name: "x", ingredients: [] },
    { name: "x", ingredients: [{ ...part, unit: "bowl" }] },
    { name: "x", ingredients: [{ ...part, amount: 0 }] },
    { name: "x", ingredients: [part], servings: 0 },
    { name: "x", ingredients: Array(31).fill(part) },
  ])
    assert.equal(recipeSchema.safeParse(invalid).success, false);
  assert.equal(
    savedMealSchema.safeParse({
      name: "x",
      items: [{ kind: "dish", name: "soup" }],
    }).success,
    false,
  );
});

/** Previews, checks nothing was saved, then saves with the token. */
async function confirmed(client, name, args, collection) {
  const before = (await collection.get()).size;
  const preview = await client.callTool({ name, arguments: args });
  assert.equal(preview.isError, undefined, preview.content[0].text);
  assert.equal(preview.structuredContent.status, "preview");
  assert.equal((await collection.get()).size, before);
  const { confirmToken } = preview.structuredContent;
  const saved = await client.callTool({
    name,
    arguments: { ...args, confirmToken },
  });
  assert.equal(saved.isError, undefined, saved.content[0].text);
  assert.equal(saved.structuredContent.status, "saved");
  const again = await client.callTool({
    name,
    arguments: { ...args, confirmToken },
  });
  assert.match(again.content[0].text, /^failed-precondition/);
  return saved;
}

async function clientFor(uid, permissions, writes = true) {
  const server = menuTools({ uid, permissions }, writes);
  const client = new Client({ name: "local-client", version: "1.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  return client;
}

test("the create tools need write access", async () => {
  const client = await clientFor("alice", ["templates:read", "menu:read"]);
  try {
    const names = (await client.listTools()).tools.map((t) => t.name);
    assert.ok(!names.includes("create_recipe"));
    assert.ok(!names.includes("create_saved_meal"));
  } finally {
    await client.close();
  }
  const writer = await clientFor("alice", ["menu:write"]);
  try {
    const tools = (await writer.listTools()).tools;
    const recipe = tools.find((t) => t.name === "create_recipe");
    assert.equal(recipe.annotations.idempotentHint, false);
    assert.equal(recipe.annotations.destructiveHint, false);
    assert.ok(tools.some((t) => t.name === "create_saved_meal"));
  } finally {
    await writer.close();
  }
});

test(
  "MCP clients create recipes and saved meals the app can use",
  { skip: !process.env.FIRESTORE_EMULATOR_HOST },
  async () => {
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    const uid = crypto.randomUUID();
    const owner = accountRef(uid);
    await owner.set({ timeZone: "Asia/Yangon" });
    await owner.collection("foods").doc("rice").set(rice);
    await owner.collection("foods").doc("oil").set(oil);
    await owner
      .collection("foods")
      .doc("old")
      .set({ ...rice, archived: true });
    const writer = await clientFor(uid, [
      "templates:read",
      "menu:read",
      "menu:write",
    ]);
    try {
      const made = await confirmed(
        writer,
        "create_recipe",
        {
          name: "ထမင်းကြော်",
          nameEn: "Fried rice",
          ingredients: [
            { foodId: "rice", amount: 2, unit: "cup" },
            { foodId: "oil", amount: 1, unit: "tbsp" },
          ],
          cookedGrams: 300,
          servings: 2,
        },
        owner.collection("foods"),
      );
      const { foodId } = made.structuredContent;
      const stored = (await owner.collection("foods").doc(foodId).get()).data();
      assert.equal(stored.type, "recipe");
      assert.deepEqual(stored.ingredients, [
        { foodId: "rice", grams: 316 },
        { foodId: "oil", grams: 15 },
      ]);
      assert.deepEqual(stored.yield, { grams: 300, servings: 2 });
      assert.deepEqual(stored.per, { amount: 300, unit: "g" });
      assert.deepEqual(stored.portions, { serving: 150 });
      assert.equal(stored.nutrients.kcal, 533.8);
      assert.ok(made.structuredContent.units.includes("serving"));

      const again = await writer.callTool({
        name: "create_recipe",
        arguments: {
          name: "ထမင်းကြော်",
          ingredients: [{ foodId: "rice", amount: 100, unit: "g" }],
        },
      });
      assert.match(again.content[0].text, /^already-exists/);
      for (const [ingredients, code] of [
        [[{ foodId: "old", amount: 1, unit: "g" }], /^failed-precondition/],
        [[{ foodId: "oil", amount: 10, unit: "g" }], /^invalid-argument/],
        [[{ foodId, amount: 1, unit: "serving" }], /^invalid-argument/],
      ])
        assert.match(
          (
            await writer.callTool({
              name: "create_recipe",
              arguments: { name: "other", ingredients },
            })
          ).content[0].text,
          code,
        );

      const meal = await confirmed(
        writer,
        "create_saved_meal",
        {
          name: "နေ့လည်စာ",
          nameEn: "Lunch",
          items: [
            { foodId, amount: 1, unit: "serving" },
            { foodId: "rice", amount: 1, unit: "cup" },
          ],
        },
        owner.collection("savedMeals"),
      );
      const { mealId } = meal.structuredContent;
      const savedMeal = (
        await owner.collection("savedMeals").doc(mealId).get()
      ).data();
      assert.deepEqual(savedMeal.items, [
        { foodId, amount: 1, unit: "serving" },
        { foodId: "rice", amount: 1, unit: "cup" },
      ]);
      assert.equal(savedMeal.nameEn, "Lunch");
      assert.ok(savedMeal.createdAt);
      for (const items of [
        [{ foodId: "rice", amount: 1, unit: "ml" }],
        [{ foodId: "rice", amount: 2000, unit: "cup" }],
      ])
        assert.match(
          (
            await writer.callTool({
              name: "create_saved_meal",
              arguments: { name: "other", items },
            })
          ).content[0].text,
          /^invalid-argument/,
        );

      const planned = await confirmed(
        writer,
        "update_week_menu",
        {
          weekStart: "2026-12-07",
          expectedRevision: 0,
          changes: [
            {
              date: "2026-12-08",
              meal: "lunch",
              op: "add",
              content: { kind: "savedMeal", mealId },
            },
          ],
        },
        owner.collection("weeks"),
      );
      assert.equal(
        planned.structuredContent.days["2026-12-08"].lunch[0].nameEn,
        "Lunch",
      );

      await assert.rejects(createRecipe(uid, { name: "", ingredients: [] }), {
        code: "invalid-argument",
      });
    } finally {
      await writer.close();
    }
  },
);
